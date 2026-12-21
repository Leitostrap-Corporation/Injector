#pragma once

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <windows.h>

#include <cstdint>
#include <string>
#include <utility>

namespace fflags {

enum class WriteResult {
    Success,
    Failed
};

// External process memory window over RobloxPlayerBeta.exe.
// Writes escalate: NtWriteVirtualMemory -> VirtualProtectEx + retry ->
// WriteProcessMemory, with a short backoff between attempts.
class ProcessMemory {
public:
    using NtWriteVM_t = LONG(NTAPI*)(HANDLE, PVOID, PVOID, SIZE_T, PSIZE_T);

    ProcessMemory();
    ~ProcessMemory();

    ProcessMemory(const ProcessMemory&) = delete;
    ProcessMemory& operator=(const ProcessMemory&) = delete;
    ProcessMemory(ProcessMemory&& other) noexcept;
    ProcessMemory& operator=(ProcessMemory&& other) noexcept;

    bool attach(std::uint32_t pid);
    void detach();

    bool is_attached() const { return handle_ != nullptr && handle_ != INVALID_HANDLE_VALUE; }
    std::uint32_t pid() const { return pid_; }
    std::uintptr_t base_address() const { return base_address_; }

    std::int32_t read_int(std::uintptr_t address);
    WriteResult write_int(std::uintptr_t address, std::int32_t value);

    // Retries the three write paths up to max_retries times.
    std::pair<bool, std::string> write_flag(std::uintptr_t address, std::int32_t value, int max_retries = 3);

private:
    void close_handle();

    HANDLE handle_ = nullptr;
    std::uint32_t pid_ = 0;
    std::uintptr_t base_address_ = 0;
    NtWriteVM_t NtWriteVirtualMemory_ = nullptr;
};

} // namespace fflags
