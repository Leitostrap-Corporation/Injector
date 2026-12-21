// driver.dll - standalone external memory + injection layer over the shared
// ProcessDriver primitives (Nt* open/read/write/protect). Exported surface is
// C-callable cdecl so the C# bridge can P/Invoke it directly.

#include "driver.hpp"
#include "json.hpp"

#include <cstring>
#include <mutex>
#include <string>

namespace {

std::mutex g_mutex;
HANDLE g_handle = nullptr;
DWORD g_pid = 0;
std::uint64_t g_moduleBase = 0;
std::uint64_t g_moduleSize = 0;
std::string g_moduleName;

void closeLocked() {
	if (g_handle != nullptr) {
		CloseHandle(g_handle);
		g_handle = nullptr;
	}
	g_pid = 0;
	g_moduleBase = 0;
	g_moduleSize = 0;
	g_moduleName.clear();
}

bool attachPidLocked(DWORD pid, const char* moduleName) {
	closeLocked();
	if (pid == 0) {
		return false;
	}

	HANDLE handle = nullptr;
	if (!leito::ntOpenProcess(pid, handle) || handle == nullptr) {
		return false;
	}
	g_handle = handle;
	g_pid = pid;

	if (moduleName != nullptr && moduleName[0] != '\0') {
		g_moduleName = moduleName;
		if (!leito::findModule(pid, g_moduleName, g_moduleBase, g_moduleSize)) {
			g_moduleBase = 0;
			g_moduleSize = 0;
		}
	}
	return true;
}

bool readLocked(std::uint64_t address, void* buffer, std::size_t size) {
	if (g_handle == nullptr || buffer == nullptr || size == 0) {
		return false;
	}
	return leito::readProcessMemory(g_handle, address, buffer, size, nullptr);
}

bool writeLocked(std::uint64_t address, const void* buffer, std::size_t size) {
	if (g_handle == nullptr || buffer == nullptr || size == 0) {
		return false;
	}
	return leito::writeProcessMemory(g_handle, address, buffer, size);
}

bool copyToBuffer(const std::string& text, char* out, int outSize) {
	if (out == nullptr || outSize <= 1) {
		return false;
	}
	const std::size_t capacity = static_cast<std::size_t>(outSize);
	if (text.size() >= capacity) {
		std::memcpy(out, text.data(), capacity - 1);
		out[capacity - 1] = '\0';
		return false;
	}
	std::memcpy(out, text.data(), text.size());
	out[text.size()] = '\0';
	return true;
}

} // namespace

extern "C" __declspec(dllexport) int __cdecl Drv_Attach(const char* exeName, const char* moduleName) {
	if (exeName == nullptr || exeName[0] == '\0') {
		return 0;
	}
	const DWORD pid = leito::findProcessIdByName(exeName);
	if (pid == 0) {
		return 0;
	}
	std::lock_guard<std::mutex> guard(g_mutex);
	return attachPidLocked(pid, moduleName) ? 1 : 0;
}

extern "C" __declspec(dllexport) int __cdecl Drv_AttachPid(unsigned long pid, const char* moduleName) {
	if (pid == 0) {
		return 0;
	}
	std::lock_guard<std::mutex> guard(g_mutex);
	return attachPidLocked(static_cast<DWORD>(pid), moduleName) ? 1 : 0;
}

extern "C" __declspec(dllexport) void __cdecl Drv_Detach() {
	std::lock_guard<std::mutex> guard(g_mutex);
	closeLocked();
}

extern "C" __declspec(dllexport) int __cdecl Drv_IsAttached() {
	std::lock_guard<std::mutex> guard(g_mutex);
	return (g_handle != nullptr && leito::processIsAlive(g_handle)) ? 1 : 0;
}

extern "C" __declspec(dllexport) unsigned long long __cdecl Drv_GetModuleBase() {
	std::lock_guard<std::mutex> guard(g_mutex);
	return static_cast<unsigned long long>(g_moduleBase);
}

extern "C" __declspec(dllexport) unsigned long __cdecl Drv_GetPid() {
	std::lock_guard<std::mutex> guard(g_mutex);
	return static_cast<unsigned long>(g_pid);
}

extern "C" __declspec(dllexport) int __cdecl Drv_Read(unsigned long long address, void* buffer, int size) {
	if (size <= 0) {
		return 0;
	}
	std::lock_guard<std::mutex> guard(g_mutex);
	if (!readLocked(static_cast<std::uint64_t>(address), buffer, static_cast<std::size_t>(size))) {
		return 0;
	}
	return 1;
}

extern "C" __declspec(dllexport) int __cdecl Drv_Write(unsigned long long address, const void* buffer, int size) {
	if (size <= 0) {
		return 0;
	}
	std::lock_guard<std::mutex> guard(g_mutex);
	return writeLocked(static_cast<std::uint64_t>(address), buffer, static_cast<std::size_t>(size)) ? 1 : 0;
}

// Injects `dllPath` into the attached process via CreateRemoteThread +
// LoadLibraryW. Full path required: the remote thread resolves relative
// paths against the game's working directory.
extern "C" __declspec(dllexport) int __cdecl Drv_Inject(const wchar_t* dllPath) {
	if (dllPath == nullptr || dllPath[0] == L'\0') {
		return 0;
	}

	std::lock_guard<std::mutex> guard(g_mutex);
	if (g_handle == nullptr || !leito::processIsAlive(g_handle)) {
		return 0;
	}

	const std::size_t bytes = (wcslen(dllPath) + 1) * sizeof(wchar_t);
	void* remote = VirtualAllocEx(g_handle, nullptr, bytes, MEM_COMMIT | MEM_RESERVE, PAGE_READWRITE);
	if (remote == nullptr) {
		return 0;
	}

	SIZE_T written = 0;
	if (!WriteProcessMemory(g_handle, remote, dllPath, bytes, &written) || written != bytes) {
		VirtualFreeEx(g_handle, remote, 0, MEM_RELEASE);
		return 0;
	}

	HMODULE kernel32 = GetModuleHandleW(L"kernel32.dll");
	const auto loadLibraryW = reinterpret_cast<LPTHREAD_START_ROUTINE>(
		GetProcAddress(kernel32, "LoadLibraryW"));
	if (loadLibraryW == nullptr) {
		VirtualFreeEx(g_handle, remote, 0, MEM_RELEASE);
		return 0;
	}

	HANDLE thread = CreateRemoteThread(g_handle, nullptr, 0, loadLibraryW, remote, 0, nullptr);
	if (thread == nullptr) {
		VirtualFreeEx(g_handle, remote, 0, MEM_RELEASE);
		return 0;
	}

	const DWORD waitResult = WaitForSingleObject(thread, 15000);
	DWORD exitCode = 0;
	GetExitCodeThread(thread, &exitCode);
	CloseHandle(thread);
	VirtualFreeEx(g_handle, remote, 0, MEM_RELEASE);

	// LoadLibraryW returns the module handle; 0 means the load failed.
	return (waitResult == WAIT_OBJECT_0 && exitCode != 0) ? 1 : 0;
}

extern "C" __declspec(dllexport) int __cdecl Drv_GetStatusJson(char* out, int outSize) {
	std::lock_guard<std::mutex> guard(g_mutex);
	const bool attached = g_handle != nullptr && leito::processIsAlive(g_handle);

	std::string json;
	json.reserve(256);
	json.append("{\"attached\":");
	json.append(attached ? "true" : "false");
	json.append(",\"pid\":");
	json.append(std::to_string(static_cast<unsigned long>(attached ? g_pid : 0)));
	json.append(",\"base\":\"");
	json.append(lsjson::hexPointer(g_moduleBase));
	json.append("\",\"module\":\"");
	json.append(g_moduleName);
	json.append("\"}");

	const bool complete = copyToBuffer(json, out, outSize);
	return complete ? 1 : 0;
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID reserved) {
	UNREFERENCED_PARAMETER(reserved);
	switch (reason) {
	case DLL_PROCESS_ATTACH:
		DisableThreadLibraryCalls(module);
		break;
	case DLL_PROCESS_DETACH:
		// If we are detaching because the host is going away, close the
		// remote handle; if FreeLibrary, leave the attached target alone.
		if (reserved == nullptr) {
			std::lock_guard<std::mutex> guard(g_mutex);
			closeLocked();
		}
		break;
	default:
		break;
	}
	return TRUE;
}
