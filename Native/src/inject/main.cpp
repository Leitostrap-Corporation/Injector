// LeitostrapInject.exe <pid> <dll>
//
// Minimal console injector: opens the target, writes the DLL path into remote
// memory, spins CreateRemoteThread on LoadLibraryW, waits for the module
// handle, reports the result on stdout. Exit codes: 0 injected, 2 bad args,
// 3 open failed, 4 path failed, 5 remote alloc/write failed, 6 thread failed,
// 7 load failed (module returned NULL / timed out).

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <Windows.h>

#include <cstdio>
#include <string>

namespace {

constexpr DWORD kTimeoutMs = 15000;

int fail(int code, const wchar_t* stage) {
	const DWORD error = GetLastError();
	std::fwprintf(stderr, L"inject failed at %ls (win32=%lu)\n", stage, error);
	return code;
}

} // namespace

int wmain(int argc, wchar_t** argv) {
	if (argc < 3) {
		std::fwprintf(stderr, L"usage: LeitostrapInject.exe <pid> <dll>\n");
		return 2;
	}

	wchar_t* end = nullptr;
	const unsigned long pid = wcstoul(argv[1], &end, 10);
	if (pid == 0 || end == argv[1]) {
		std::fwprintf(stderr, L"invalid pid: %ls\n", argv[1]);
		return 2;
	}

	// Absolute path: LoadLibraryW in the remote process resolves relative
	// paths against the target's working directory, not ours.
	wchar_t fullPath[MAX_PATH] = {};
	const DWORD length = GetFullPathNameW(argv[2], MAX_PATH, fullPath, nullptr);
	if (length == 0 || length >= MAX_PATH) {
		return fail(3, L"GetFullPathNameW");
	}

	const DWORD attributes = GetFileAttributesW(fullPath);
	if (attributes == INVALID_FILE_ATTRIBUTES || (attributes & FILE_ATTRIBUTE_DIRECTORY) != 0) {
		std::fwprintf(stderr, L"dll not found: %ls\n", fullPath);
		return 4;
	}

	HANDLE process = OpenProcess(
		PROCESS_CREATE_THREAD | PROCESS_QUERY_INFORMATION |
		PROCESS_VM_OPERATION | PROCESS_VM_WRITE | PROCESS_VM_READ,
		FALSE, static_cast<DWORD>(pid));
	if (process == nullptr) {
		return fail(3, L"OpenProcess");
	}

	const std::size_t bytes = (wcslen(fullPath) + 1) * sizeof(wchar_t);
	void* remote = VirtualAllocEx(process, nullptr, bytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
	if (remote == nullptr) {
		CloseHandle(process);
		return fail(5, L"VirtualAllocEx");
	}

	SIZE_T written = 0;
	if (!WriteProcessMemory(process, remote, fullPath, bytes, &written) || written != bytes) {
		VirtualFreeEx(process, remote, 0, MEM_RELEASE);
		CloseHandle(process);
		return fail(5, L"WriteProcessMemory");
	}

	HMODULE kernel32 = GetModuleHandleW(L"kernel32.dll");
	const auto loadLibraryW = reinterpret_cast<LPTHREAD_START_ROUTINE>(
		GetProcAddress(kernel32, "LoadLibraryW"));
	if (loadLibraryW == nullptr) {
		VirtualFreeEx(process, remote, 0, MEM_RELEASE);
		CloseHandle(process);
		return fail(6, L"GetProcAddress(LoadLibraryW)");
	}

	HANDLE thread = CreateRemoteThread(process, nullptr, 0, loadLibraryW, remote, 0, nullptr);
	if (thread == nullptr) {
		VirtualFreeEx(process, remote, 0, MEM_RELEASE);
		CloseHandle(process);
		return fail(6, L"CreateRemoteThread");
	}

	const DWORD waitResult = WaitForSingleObject(thread, kTimeoutMs);
	DWORD exitCode = 0;
	GetExitCodeThread(thread, &exitCode);
	CloseHandle(thread);
	VirtualFreeEx(process, remote, 0, MEM_RELEASE);
	CloseHandle(process);

	if (waitResult != WAIT_OBJECT_0) {
		std::fwprintf(stderr, L"inject timed out after %lu ms\n", kTimeoutMs);
		return 7;
	}
	if (exitCode == 0) {
		std::fwprintf(stderr, L"LoadLibraryW returned NULL in pid %lu\n", pid);
		return 7;
	}

	std::wprintf(L"injected ok: pid=%lu module=0x%llX\n",
		pid, static_cast<unsigned long long>(exitCode));
	return 0;
}
