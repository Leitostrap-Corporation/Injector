#pragma once
#include <Windows.h>
#include <winternl.h>
#include <TlHelp32.h>
#include <Psapi.h>
#include <string>
#include <vector>
#include <deque>
#include <atomic>
#include <chrono>
#include <thread>
#include <cstdint>
#include <cstring>
#include <cstdio>
#include <algorithm>

#pragma comment(lib, "ntdll.lib")
#pragma comment(lib, "psapi.lib")

extern "C" NTSTATUS NTAPI NtOpenProcess(
	PHANDLE ProcessHandle,
	ACCESS_MASK DesiredAccess,
	POBJECT_ATTRIBUTES ObjectAttributes,
	CLIENT_ID* ClientId);

extern "C" NTSTATUS NTAPI NtReadVirtualMemory(
	HANDLE ProcessHandle,
	PVOID BaseAddress,
	PVOID Buffer,
	SIZE_T NumberOfBytesToRead,
	PSIZE_T NumberOfBytesRead);

extern "C" NTSTATUS NTAPI NtWriteVirtualMemory(
	HANDLE ProcessHandle,
	PVOID BaseAddress,
	PVOID Buffer,
	SIZE_T NumberOfBytesToWrite,
	PSIZE_T NumberOfBytesWritten);

namespace leito {

	constexpr std::uint64_t kMinValidPointer = 0x10000ull;
	constexpr std::uint64_t kMaxValidPointer = 0x7FFFFFFFFFFFull;
	constexpr std::size_t kMaxTransferSize = 64ull * 1024ull * 1024ull;
	constexpr std::size_t kLogRingCapacity = 512;

	enum class LogLevel : int {
		Debug = 0,
		Info = 1,
		Warning = 2,
		Error = 3
	};

	inline const char* logLevelName(LogLevel level) {
		switch (level) {
		case LogLevel::Debug: return "DEBUG";
		case LogLevel::Info: return "INFO";
		case LogLevel::Warning: return "WARN";
		case LogLevel::Error: return "ERROR";
		default: return "INFO";
		}
	}

	class LogRing {
	public:
		LogRing() {
			InitializeSRWLock(&lock_);
			entries_.clear();
		}

		LogRing(const LogRing&) = delete;
		LogRing& operator=(const LogRing&) = delete;

		void push(const std::string& line) {
			AcquireSRWLockExclusive(&lock_);
			if (entries_.size() >= kLogRingCapacity) {
				entries_.pop_front();
			}
			entries_.push_back(line);
			total_.fetch_add(1, std::memory_order_relaxed);
			ReleaseSRWLockExclusive(&lock_);
		}

		bool pop(std::string& out) {
			AcquireSRWLockExclusive(&lock_);
			if (entries_.empty()) {
				ReleaseSRWLockExclusive(&lock_);
				return false;
			}
			out = std::move(entries_.front());
			entries_.pop_front();
			ReleaseSRWLockExclusive(&lock_);
			return true;
		}

		std::size_t size() {
			AcquireSRWLockShared(&lock_);
			const std::size_t n = entries_.size();
			ReleaseSRWLockShared(&lock_);
			return n;
		}

		std::uint64_t total() const {
			return total_.load(std::memory_order_relaxed);
		}

	private:
		SRWLOCK lock_;
		std::deque<std::string> entries_;
		std::atomic<std::uint64_t> total_{ 0 };
	};

	inline LogRing& logRing() {
		static LogRing ring;
		return ring;
	}

	inline void logMessage(LogLevel level, const std::string& message) {
		SYSTEMTIME st{};
		GetLocalTime(&st);
		char stamp[64]{};
		std::snprintf(stamp, sizeof(stamp), "%02u:%02u:%02u.%03u",
			static_cast<unsigned>(st.wHour),
			static_cast<unsigned>(st.wMinute),
			static_cast<unsigned>(st.wSecond),
			static_cast<unsigned>(st.wMilliseconds));
		std::string line;
		line.reserve(message.size() + 32);
		line.append("[");
		line.append(stamp);
		line.append("][");
		line.append(logLevelName(level));
		line.append("] ");
		line.append(message);
		logRing().push(line);
	}

	inline bool popLogMessage(std::string& out) {
		return logRing().pop(out);
	}

	inline bool isValidUserPointer(std::uint64_t pointer) {
		return pointer >= kMinValidPointer && pointer <= kMaxValidPointer;
	}

	class SnapshotHandle {
	public:
		SnapshotHandle(DWORD flags, DWORD processId) : handle_(CreateToolhelp32Snapshot(flags, processId)) {}
		~SnapshotHandle() { reset(); }

		SnapshotHandle(const SnapshotHandle&) = delete;
		SnapshotHandle& operator=(const SnapshotHandle&) = delete;

		bool valid() const {
			return handle_ != INVALID_HANDLE_VALUE && handle_ != nullptr;
		}

		HANDLE get() const { return handle_; }

		void reset() {
			if (handle_ != INVALID_HANDLE_VALUE && handle_ != nullptr) {
				CloseHandle(handle_);
			}
			handle_ = INVALID_HANDLE_VALUE;
		}

	private:
		HANDLE handle_;
	};

	class ProcessHandle {
	public:
		ProcessHandle() = default;
		explicit ProcessHandle(HANDLE value) : handle_(value) {}
		~ProcessHandle() { close(); }

		ProcessHandle(const ProcessHandle&) = delete;
		ProcessHandle& operator=(const ProcessHandle&) = delete;

		ProcessHandle(ProcessHandle&& other) noexcept : handle_(other.handle_) {
			other.handle_ = nullptr;
		}

		ProcessHandle& operator=(ProcessHandle&& other) noexcept {
			if (this != &other) {
				close();
				handle_ = other.handle_;
				other.handle_ = nullptr;
			}
			return *this;
		}

		HANDLE get() const { return handle_; }
		bool valid() const { return handle_ != nullptr && handle_ != INVALID_HANDLE_VALUE; }

		void reset(HANDLE value = nullptr) {
			close();
			handle_ = value;
		}

		HANDLE release() {
			HANDLE value = handle_;
			handle_ = nullptr;
			return value;
		}

	private:
		void close() {
			if (handle_ != nullptr && handle_ != INVALID_HANDLE_VALUE) {
				CloseHandle(handle_);
			}
			handle_ = nullptr;
		}

		HANDLE handle_ = nullptr;
	};

	inline std::wstring toWide(const std::string& text) {
		if (text.empty()) {
			return std::wstring();
		}
		const int needed = MultiByteToWideChar(CP_UTF8, 0, text.c_str(), -1, nullptr, 0);
		if (needed <= 0) {
			return std::wstring();
		}
		std::wstring wide(static_cast<std::size_t>(needed), L'\0');
		const int written = MultiByteToWideChar(CP_UTF8, 0, text.c_str(), -1, wide.data(), needed);
		if (written <= 0) {
			return std::wstring();
		}
		wide.resize(static_cast<std::size_t>(written - 1));
		return wide;
	}

	inline bool equalsIgnoreCase(const char* left, const char* right) {
		if (left == nullptr || right == nullptr) {
			return false;
		}
		return _stricmp(left, right) == 0;
	}

	inline bool equalsIgnoreCaseW(const wchar_t* left, const wchar_t* right) {
		if (left == nullptr || right == nullptr) {
			return false;
		}
		return _wcsicmp(left, right) == 0;
	}

	inline DWORD findProcessIdByName(const std::string& exeName) {
		if (exeName.empty()) {
			return 0;
		}
		const std::wstring wideName = toWide(exeName);
		if (wideName.empty()) {
			return 0;
		}

		SnapshotHandle snapshot(TH32CS_SNAPPROCESS, 0);
		if (!snapshot.valid()) {
			logMessage(LogLevel::Error, "process snapshot could not be created");
			return 0;
		}

		PROCESSENTRY32W entry{};
		entry.dwSize = static_cast<DWORD>(sizeof(entry));
		if (!Process32FirstW(snapshot.get(), &entry)) {
			return 0;
		}

		DWORD found = 0;
		do {
			if (equalsIgnoreCaseW(entry.szExeFile, wideName.c_str())) {
				found = entry.th32ProcessID;
				break;
			}
		} while (Process32NextW(snapshot.get(), &entry));

		return found;
	}

	inline bool processIsAlive(HANDLE process) {
		if (process == nullptr || process == INVALID_HANDLE_VALUE) {
			return false;
		}
		DWORD code = 0;
		if (!GetExitCodeProcess(process, &code)) {
			return false;
		}
		return code == STILL_ACTIVE;
	}

	inline bool ntOpenProcess(DWORD processId, HANDLE& outHandle) {
		outHandle = nullptr;
		if (processId == 0) {
			return false;
		}

		const ACCESS_MASK attempts[] = {
			static_cast<ACCESS_MASK>(PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION | PROCESS_QUERY_INFORMATION),
			static_cast<ACCESS_MASK>(PROCESS_ALL_ACCESS),
			static_cast<ACCESS_MASK>(0x1F0FFF)
		};

		for (ACCESS_MASK access : attempts) {
			OBJECT_ATTRIBUTES attributes{};
			InitializeObjectAttributes(&attributes, nullptr, 0, nullptr, nullptr);
			CLIENT_ID clientId{};
			clientId.UniqueProcess = reinterpret_cast<HANDLE>(static_cast<ULONG_PTR>(processId));
			clientId.UniqueThread = nullptr;

			HANDLE handle = nullptr;
			const NTSTATUS status = NtOpenProcess(&handle, access, &attributes, &clientId);
			if (status >= 0 && handle != nullptr && handle != INVALID_HANDLE_VALUE) {
				outHandle = handle;
				return true;
			}
			if (handle != nullptr && handle != INVALID_HANDLE_VALUE) {
				CloseHandle(handle);
			}
		}

		HANDLE fallback = OpenProcess(PROCESS_ALL_ACCESS, FALSE, processId);
		if (fallback == nullptr || fallback == INVALID_HANDLE_VALUE) {
			fallback = OpenProcess(PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION | PROCESS_QUERY_INFORMATION, FALSE, processId);
		}
		if (fallback == nullptr || fallback == INVALID_HANDLE_VALUE) {
			return false;
		}

		outHandle = fallback;
		return true;
	}

	inline bool readProcessMemory(HANDLE process, std::uint64_t address, void* buffer, std::size_t size, std::size_t* bytesReadOut = nullptr) {
		if (bytesReadOut != nullptr) {
			*bytesReadOut = 0;
		}
		if (!processIsAlive(process) || buffer == nullptr || size == 0 || size > kMaxTransferSize) {
			return false;
		}
		if (!isValidUserPointer(address) || address + size < address) {
			return false;
		}

		SIZE_T read = 0;
		const NTSTATUS status = NtReadVirtualMemory(
			process,
			reinterpret_cast<PVOID>(static_cast<ULONG_PTR>(address)),
			buffer,
			size,
			&read);
		if (status >= 0 && read == size) {
			if (bytesReadOut != nullptr) {
				*bytesReadOut = read;
			}
			return true;
		}

		SIZE_T fallbackRead = 0;
		if (ReadProcessMemory(process, reinterpret_cast<LPCVOID>(static_cast<ULONG_PTR>(address)), buffer, size, &fallbackRead) &&
			fallbackRead == size) {
			if (bytesReadOut != nullptr) {
				*bytesReadOut = fallbackRead;
			}
			return true;
		}
		return false;
	}

	inline bool protectProcessMemory(HANDLE process, std::uint64_t address, std::size_t size, DWORD newProtection, DWORD* oldProtection) {
		DWORD previous = 0;
		const BOOL ok = VirtualProtectEx(
			process,
			reinterpret_cast<LPVOID>(static_cast<ULONG_PTR>(address)),
			size,
			newProtection,
			&previous);
		if (oldProtection != nullptr) {
			*oldProtection = previous;
		}
		return ok != FALSE;
	}

	inline bool writeProcessMemory(HANDLE process, std::uint64_t address, const void* buffer, std::size_t size, int retries = 3) {
		if (!processIsAlive(process) || buffer == nullptr || size == 0 || size > kMaxTransferSize) {
			return false;
		}
		if (!isValidUserPointer(address) || address + size < address) {
			return false;
		}

		const int attempts = retries < 1 ? 1 : retries;
		for (int attempt = 0; attempt < attempts; ++attempt) {
			SIZE_T written = 0;
			const NTSTATUS status = NtWriteVirtualMemory(
				process,
				reinterpret_cast<PVOID>(static_cast<ULONG_PTR>(address)),
				const_cast<void*>(buffer),
				size,
				&written);
			if (status >= 0 && written == size) {
				return true;
			}

			DWORD oldProtection = 0;
			if (protectProcessMemory(process, address, size, PAGE_EXECUTE_READWRITE, &oldProtection)) {
				SIZE_T secondWritten = 0;
				const NTSTATUS second = NtWriteVirtualMemory(
					process,
					reinterpret_cast<PVOID>(static_cast<ULONG_PTR>(address)),
					const_cast<void*>(buffer),
					size,
					&secondWritten);
				DWORD restored = 0;
				protectProcessMemory(process, address, size, oldProtection, &restored);
				if (second >= 0 && secondWritten == size) {
					return true;
				}
			}

			SIZE_T apiWritten = 0;
			if (WriteProcessMemory(
				process,
				reinterpret_cast<LPVOID>(static_cast<ULONG_PTR>(address)),
				buffer,
				size,
				&apiWritten) &&
				apiWritten == size) {
				return true;
			}

			if (attempt + 1 < attempts) {
				std::this_thread::sleep_for(std::chrono::milliseconds(50 * (attempt + 1)));
			}
		}
		return false;
	}

	inline bool findModule(DWORD processId, const std::string& moduleName, std::uint64_t& baseOut, std::uint64_t& sizeOut) {
		baseOut = 0;
		sizeOut = 0;
		if (processId == 0 || moduleName.empty()) {
			return false;
		}

		const std::wstring wideName = toWide(moduleName);
		if (wideName.empty()) {
			return false;
		}

		{
			SnapshotHandle snapshot(static_cast<DWORD>(TH32CS_SNAPMODULE) | static_cast<DWORD>(TH32CS_SNAPMODULE32), processId);
			if (snapshot.valid()) {
				MODULEENTRY32W entry{};
				entry.dwSize = static_cast<DWORD>(sizeof(entry));
				if (Module32FirstW(snapshot.get(), &entry)) {
					do {
						if (equalsIgnoreCaseW(entry.szModule, wideName.c_str())) {
							baseOut = reinterpret_cast<std::uint64_t>(entry.modBaseAddr);
							sizeOut = static_cast<std::uint64_t>(entry.modBaseSize);
							return baseOut != 0;
						}
					} while (Module32NextW(snapshot.get(), &entry));
				}
			}
		}

		HANDLE process = nullptr;
		if (!ntOpenProcess(processId, process)) {
			return false;
		}
		ProcessHandle guard(process);

		HMODULE modules[1024]{};
		DWORD needed = 0;
		if (!EnumProcessModules(process, modules, static_cast<DWORD>(sizeof(modules)), &needed)) {
			return false;
		}

		const std::size_t count = static_cast<std::size_t>(needed) / sizeof(HMODULE);
		const std::size_t limit = count < 1024 ? count : 1024;
		for (std::size_t index = 0; index < limit; ++index) {
			wchar_t name[MAX_PATH]{};
			if (GetModuleBaseNameW(process, modules[index], name, MAX_PATH) == 0) {
				continue;
			}
			if (equalsIgnoreCaseW(name, wideName.c_str())) {
				baseOut = reinterpret_cast<std::uint64_t>(modules[index]);
				MODULEINFO info{};
				if (GetModuleInformation(process, modules[index], &info, sizeof(info))) {
					sizeOut = static_cast<std::uint64_t>(info.SizeOfImage);
				}
				return baseOut != 0;
			}
		}
		return false;
	}

	class ProcessDriver {
	public:
		ProcessDriver() = default;

		ProcessDriver(const ProcessDriver&) = delete;
		ProcessDriver& operator=(const ProcessDriver&) = delete;

		bool attach(const std::string& exeName) {
			if (exeName.empty()) {
				return false;
			}

			const DWORD targetPid = findProcessIdByName(exeName);
			if (targetPid == 0) {
				return false;
			}

			if (isAttached() && pid_ == targetPid && processName_ == exeName) {
				return true;
			}

			detach();

			HANDLE handle = nullptr;
			if (!ntOpenProcess(targetPid, handle)) {
				logMessage(LogLevel::Error, "OpenProcess failed for " + exeName);
				return false;
			}

			handle_.reset(handle);
			pid_ = targetPid;
			processName_ = exeName;

			std::uint64_t base = 0;
			std::uint64_t size = 0;
			for (int attempt = 0; attempt < 10; ++attempt) {
				if (findModule(pid_, exeName, base, size)) {
					moduleBase_ = base;
					moduleSize_ = size;
					break;
				}
				std::this_thread::sleep_for(std::chrono::milliseconds(150));
			}

			logMessage(LogLevel::Info, "attached to " + exeName + " pid=" + std::to_string(pid_) + " base=0x" + toHex(moduleBase_));
			return true;
		}

		void detach() {
			if (handle_.valid()) {
				logMessage(LogLevel::Info, "detached from pid=" + std::to_string(pid_));
			}
			handle_.reset();
			pid_ = 0;
			moduleBase_ = 0;
			moduleSize_ = 0;
			processName_.clear();
		}

		bool isAttached() const {
			if (!handle_.valid() || pid_ == 0) {
				return false;
			}
			return processIsAlive(handle_.get());
		}

		HANDLE handle() const { return handle_.get(); }
		DWORD processId() const { return pid_; }
		std::uint64_t moduleBase() const { return moduleBase_; }
		std::uint64_t moduleSize() const { return moduleSize_; }
		const std::string& processName() const { return processName_; }

		bool refreshModule(const std::string& moduleName) {
			if (!isAttached()) {
				return false;
			}
			std::uint64_t base = 0;
			std::uint64_t size = 0;
			if (!findModule(pid_, moduleName, base, size)) {
				return false;
			}
			moduleBase_ = base;
			moduleSize_ = size;
			return true;
		}

		bool readBytes(std::uint64_t address, void* buffer, std::size_t size) const {
			return readProcessMemory(handle_.get(), address, buffer, size);
		}

		template <typename T>
		T read(std::uint64_t address) const {
			T value{};
			if (!readBytes(address, &value, sizeof(T))) {
				return T{};
			}
			return value;
		}

		bool writeBytes(std::uint64_t address, const void* buffer, std::size_t size) const {
			return writeProcessMemory(handle_.get(), address, buffer, size);
		}

		template <typename T>
		bool write(std::uint64_t address, const T& value) const {
			return writeBytes(address, &value, sizeof(T));
		}

		std::uint64_t allocate(std::size_t size) const {
			if (!isAttached() || size == 0 || size > kMaxTransferSize) {
				return 0;
			}
			void* region = VirtualAllocEx(
				handle_.get(),
				nullptr,
				size,
				MEM_RESERVE | MEM_COMMIT,
				PAGE_READWRITE);
			return reinterpret_cast<std::uint64_t>(region);
		}

		bool freeMemory(std::uint64_t address) const {
			if (!isAttached() || !isValidUserPointer(address)) {
				return false;
			}
			return VirtualFreeEx(
				handle_.get(),
				reinterpret_cast<LPVOID>(static_cast<ULONG_PTR>(address)),
				0,
				MEM_RELEASE) != FALSE;
		}

		bool protect(std::uint64_t address, std::size_t size, DWORD newProtection, DWORD* oldProtection = nullptr) const {
			if (!isAttached() || size == 0) {
				return false;
			}
			return protectProcessMemory(handle_.get(), address, size, newProtection, oldProtection);
		}

	private:
		static std::string toHex(std::uint64_t value) {
			char buffer[32]{};
			std::snprintf(buffer, sizeof(buffer), "%llx", static_cast<unsigned long long>(value));
			return std::string(buffer);
		}

		ProcessHandle handle_;
		DWORD pid_ = 0;
		std::uint64_t moduleBase_ = 0;
		std::uint64_t moduleSize_ = 0;
		std::string processName_;
	};

	inline ProcessDriver& driver() {
		static ProcessDriver instance;
		return instance;
	}

	namespace roblox {

		inline std::string readString(const ProcessDriver& process, std::uint64_t address) {
			if (!isValidUserPointer(address)) {
				return std::string();
			}

			const std::int32_t capacity = process.read<std::int32_t>(address + 0x10);
			const std::int32_t length = process.read<std::int32_t>(address + 0x18);
			if (length <= 0 || length > 0x10000) {
				return std::string();
			}

			std::uint64_t bufferAddress = address;
			if (capacity >= 16 || length >= 16) {
				bufferAddress = process.read<std::uint64_t>(address);
				if (!isValidUserPointer(bufferAddress)) {
					return std::string();
				}
			}

			std::vector<char> buffer(static_cast<std::size_t>(length) + 1, '\0');
			if (!process.readBytes(bufferAddress, buffer.data(), static_cast<std::size_t>(length))) {
				return std::string();
			}
			buffer[static_cast<std::size_t>(length)] = '\0';
			return std::string(buffer.data());
		}

		inline bool writeString(const ProcessDriver& process, std::uint64_t address, const std::string& value) {
			if (!isValidUserPointer(address) || value.size() > 0x10000) {
				return false;
			}

			const std::int32_t capacity = process.read<std::int32_t>(address + 0x10);
			const std::int32_t length = process.read<std::int32_t>(address + 0x18);
			if (length < 0 || length > 0x10000 || capacity < 0 || capacity > 0x10000) {
				return false;
			}

			const std::size_t newLength = value.size();
			std::vector<char> payload(newLength + 1, '\0');
			if (newLength > 0) {
				std::memcpy(payload.data(), value.data(), newLength);
			}

			if (newLength < 16) {
				if (!process.writeBytes(address, payload.data(), payload.size())) {
					return false;
				}
				const std::int32_t inlineCapacity = 15;
				return process.write<std::int32_t>(address + 0x10, inlineCapacity) &&
					process.write<std::int32_t>(address + 0x18, static_cast<std::int32_t>(newLength));
			}

			const std::uint64_t heapBuffer = process.read<std::uint64_t>(address);
			if (isValidUserPointer(heapBuffer) && static_cast<std::size_t>(capacity) >= newLength) {
				if (!process.writeBytes(heapBuffer, payload.data(), payload.size())) {
					return false;
				}
				return process.write<std::int32_t>(address + 0x18, static_cast<std::int32_t>(newLength));
			}

			const std::uint64_t fresh = process.allocate(newLength + 1);
			if (fresh == 0) {
				return false;
			}
			if (!process.writeBytes(fresh, payload.data(), payload.size())) {
				process.freeMemory(fresh);
				return false;
			}
			if (!process.write<std::uint64_t>(address, fresh)) {
				return false;
			}
			if (!process.write<std::int32_t>(address + 0x10, static_cast<std::int32_t>(newLength))) {
				return false;
			}
			return process.write<std::int32_t>(address + 0x18, static_cast<std::int32_t>(newLength));
		}

	}

}
