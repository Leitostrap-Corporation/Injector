#include "fflags/memory.h"
#include <psapi.h>
#include <string>

namespace fflags {

ProcessMemory::ProcessMemory() = default;

ProcessMemory::~ProcessMemory() {
    close_handle();
}

ProcessMemory::ProcessMemory(ProcessMemory&& other) noexcept
    : handle_(other.handle_), pid_(other.pid_), base_address_(other.base_address_),
      NtWriteVirtualMemory_(other.NtWriteVirtualMemory_) {
    other.handle_ = nullptr;
    other.pid_ = 0;
    other.base_address_ = 0;
    other.NtWriteVirtualMemory_ = nullptr;
}

ProcessMemory& ProcessMemory::operator=(ProcessMemory&& other) noexcept {
    if (this != &other) {
        close_handle();
        handle_ = other.handle_;
        pid_ = other.pid_;
        base_address_ = other.base_address_;
        NtWriteVirtualMemory_ = other.NtWriteVirtualMemory_;
        other.handle_ = nullptr;
        other.pid_ = 0;
        other.base_address_ = 0;
        other.NtWriteVirtualMemory_ = nullptr;
    }
    return *this;
}

void ProcessMemory::close_handle() {
    if (handle_) {
        CloseHandle(handle_);
        handle_ = nullptr;
    }
    pid_ = 0;
    base_address_ = 0;
    NtWriteVirtualMemory_ = nullptr;
}

bool ProcessMemory::attach(uint32_t pid) {
    close_handle();

    handle_ = OpenProcess(
        PROCESS_QUERY_INFORMATION | PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION,
        FALSE, pid);
    if (!handle_) return false;

    pid_ = pid;

    // Get base address of RobloxPlayerBeta.exe
    HMODULE modules[1024];
    DWORD needed = 0;
    if (EnumProcessModules(handle_, modules, sizeof(modules), &needed)) {
        for (DWORD i = 0; i < needed / sizeof(HMODULE); i++) {
            wchar_t name[MAX_PATH]{};
            GetModuleBaseNameW(handle_, modules[i], name, MAX_PATH);
            if (_wcsicmp(name, L"RobloxPlayerBeta.exe") == 0) {
                base_address_ = reinterpret_cast<uintptr_t>(modules[i]);
                break;
            }
        }
    }

    if (base_address_ == 0) {
        close_handle();
        return false;
    }

    // Load NtWriteVirtualMemory from ntdll
    HMODULE ntdll = GetModuleHandleW(L"ntdll.dll");
    if (ntdll) {
        NtWriteVirtualMemory_ = reinterpret_cast<NtWriteVM_t>(
            GetProcAddress(ntdll, "NtWriteVirtualMemory"));
    }

    return true;
}

void ProcessMemory::detach() {
    close_handle();
}

int32_t ProcessMemory::read_int(uintptr_t address) {
    int32_t value = 0;
    SIZE_T bytes_read = 0;
    if (ReadProcessMemory(handle_, reinterpret_cast<LPCVOID>(address),
        &value, sizeof(value), &bytes_read)) {
        return value;
    }
    return 0;
}

WriteResult ProcessMemory::write_int(uintptr_t address, int32_t value) {
    SIZE_T bytes_written = 0;
    if (WriteProcessMemory(handle_, reinterpret_cast<LPVOID>(address),
        &value, sizeof(value), &bytes_written)) {
        return WriteResult::Success;
    }
    return WriteResult::Failed;
}

std::pair<bool, std::string> ProcessMemory::write_flag(uintptr_t address, int32_t value, int max_retries) {
    if (!handle_) return {false, "Not attached to process"};

    for (int attempt = 0; attempt < max_retries; attempt++) {
        // --- Attempt 1: NtWriteVirtualMemory direct ---
        if (NtWriteVirtualMemory_) {
            SIZE_T bytes_written = 0;
            LONG status = NtWriteVirtualMemory_(
                handle_, reinterpret_cast<PVOID>(address),
                &value, sizeof(value), &bytes_written);
            if (status == 0)
                return {true, ""};
        }

        // --- Attempt 2: VirtualProtectEx + NtWriteVirtualMemory ---
        if (NtWriteVirtualMemory_) {
            DWORD old_protect = 0;
            if (VirtualProtectEx(handle_, reinterpret_cast<LPVOID>(address),
                sizeof(value), PAGE_EXECUTE_READWRITE, &old_protect)) {
                SIZE_T bytes_written = 0;
                LONG status = NtWriteVirtualMemory_(
                    handle_, reinterpret_cast<PVOID>(address),
                    &value, sizeof(value), &bytes_written);
                // Restore protection
                DWORD dummy = 0;
                VirtualProtectEx(handle_, reinterpret_cast<LPVOID>(address),
                    sizeof(value), old_protect, &dummy);
                if (status == 0)
                    return {true, ""};
            }
        }

        // --- Attempt 3: WriteProcessMemory fallback ---
        {
            SIZE_T bytes_written = 0;
            if (WriteProcessMemory(handle_, reinterpret_cast<LPVOID>(address),
                &value, sizeof(value), &bytes_written) && bytes_written == sizeof(value)) {
                return {true, ""};
            }
        }

        // Delay before retry: 50ms, 100ms, ...
        if (attempt < max_retries - 1)
            Sleep(static_cast<DWORD>(50 * (attempt + 1)));
    }

    return {false, "All write methods failed after " + std::to_string(max_retries) + " attempts"};
}

} // namespace fflags
