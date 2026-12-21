#pragma once
// Remote process window over RobloxPlayerBeta.exe used by the sky shader
// pipeline (external patching: read/write/protect/alloc in the game).

#ifndef WIN32_LEAN_AND_MEAN
#define WIN32_LEAN_AND_MEAN
#endif
#include <Windows.h>
#include <TlHelp32.h>

#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

class Memory {
public:
    Memory() = default;
    ~Memory() { Detach(); }

    Memory(const Memory&) = delete;
    Memory& operator=(const Memory&) = delete;

    // Opens (or re-opens) a handle to the live Roblox player process.
    bool AttachToRoblox() {
        const DWORD pid = FindRobloxPid();
        if (pid == 0) {
            return false;
        }
        return Attach(pid);
    }

    bool Attach(DWORD pid) {
        if (handle_ != nullptr && pid_ == pid) {
            return true;
        }
        Detach();
        HANDLE raw = OpenProcess(
            PROCESS_VM_READ | PROCESS_VM_WRITE | PROCESS_VM_OPERATION |
            PROCESS_QUERY_INFORMATION | PROCESS_CREATE_THREAD,
            FALSE, pid);
        if (raw == nullptr) {
            return false;
        }
        handle_ = raw;
        pid_ = pid;
        moduleBase_ = 0;
        return true;
    }

    void Detach() {
        if (handle_ != nullptr) {
            CloseHandle(handle_);
            handle_ = nullptr;
        }
        pid_ = 0;
        moduleBase_ = 0;
    }

    // Lazy: callers in the shader pipeline ask first, we attach on demand.
    bool IsAttached() {
        if (handle_ != nullptr && IsAlive()) {
            return true;
        }
        if (handle_ != nullptr) {
            Detach();
        }
        return AttachToRoblox();
    }

    bool IsAlive() const {
        if (handle_ == nullptr) {
            return false;
        }
        DWORD code = 0;
        if (!GetExitCodeProcess(handle_, &code)) {
            return false;
        }
        return code == STILL_ACTIVE;
    }

    HANDLE GetHandle() const { return handle_; }
    DWORD ProcessId() const { return pid_; }

    std::uintptr_t GetModuleBase(const wchar_t* name) const {
        if (handle_ == nullptr || name == nullptr) {
            return 0;
        }
        if (moduleBase_ != 0 && _wcsicmp(name, L"RobloxPlayerBeta.exe") == 0) {
            return moduleBase_;
        }

        HANDLE snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid_);
        if (snapshot == INVALID_HANDLE_VALUE) {
            return 0;
        }
        std::uintptr_t found = 0;
        MODULEENTRY32W entry{};
        entry.dwSize = sizeof(entry);
        if (Module32FirstW(snapshot, &entry)) {
            do {
                if (_wcsicmp(entry.szModule, name) == 0) {
                    found = reinterpret_cast<std::uintptr_t>(entry.modBaseAddr);
                    break;
                }
            } while (Module32NextW(snapshot, &entry));
        }
        CloseHandle(snapshot);
        if (found != 0 && _wcsicmp(name, L"RobloxPlayerBeta.exe") == 0) {
            moduleBase_ = found;
        }
        return found;
    }

    // Committed, readable, non-guard page check - a cheap validity probe for
    // pointers that came out of the game's memory.
    bool IsValid(std::uintptr_t address) const {
        if (handle_ == nullptr || address < 0x10000) {
            return false;
        }
        MEMORY_BASIC_INFORMATION info{};
        if (VirtualQueryEx(handle_, reinterpret_cast<LPCVOID>(address), &info, sizeof(info)) == 0) {
            return false;
        }
        if (info.State != MEM_COMMIT || (info.Protect & (PAGE_GUARD | PAGE_NOACCESS)) != 0) {
            return false;
        }
        const DWORD protect = info.Protect & 0xFF;
        return protect == PAGE_READONLY || protect == PAGE_READWRITE ||
            protect == PAGE_WRITECOPY || protect == PAGE_EXECUTE_READ ||
            protect == PAGE_EXECUTE_READWRITE || protect == PAGE_EXECUTE_WRITECOPY;
    }

    std::size_t ReadRaw(std::uintptr_t address, void* buffer, std::size_t size) const {
        if (handle_ == nullptr || buffer == nullptr || size == 0) {
            return 0;
        }
        SIZE_T read = 0;
        if (!ReadProcessMemory(handle_, reinterpret_cast<LPCVOID>(address), buffer, size, &read)) {
            return 0;
        }
        return static_cast<std::size_t>(read);
    }

    std::size_t WriteRaw(std::uintptr_t address, const void* buffer, std::size_t size) const {
        if (handle_ == nullptr || buffer == nullptr || size == 0) {
            return 0;
        }
        SIZE_T written = 0;
        if (!WriteProcessMemory(handle_, reinterpret_cast<LPVOID>(address), buffer, size, &written)) {
            return 0;
        }
        return static_cast<std::size_t>(written);
    }

    template <class T>
    T Read(std::uintptr_t address) const {
        T value{};
        if (ReadRaw(address, &value, sizeof(T)) != sizeof(T)) {
            return T{};
        }
        return value;
    }

    template <class T>
    bool Write(std::uintptr_t address, const T& value) {
        return WriteRaw(address, &value, sizeof(T)) == sizeof(T);
    }

    bool Protect(std::uintptr_t address, std::size_t size, DWORD protection, DWORD* oldProtection) {
        if (handle_ == nullptr || size == 0) {
            return false;
        }
        DWORD previous = 0;
        if (!VirtualProtectEx(handle_, reinterpret_cast<LPVOID>(address), size, protection, &previous)) {
            return false;
        }
        if (oldProtection != nullptr) {
            *oldProtection = previous;
        }
        return true;
    }

    std::uintptr_t Alloc(std::size_t size, DWORD protection) {
        if (handle_ == nullptr || size == 0) {
            return 0;
        }
        void* remote = VirtualAllocEx(handle_, nullptr, size, MEM_COMMIT | MEM_RESERVE, protection);
        return reinterpret_cast<std::uintptr_t>(remote);
    }

    void Free(std::uintptr_t address) {
        if (handle_ == nullptr || address == 0) {
            return;
        }
        VirtualFreeEx(handle_, reinterpret_cast<LPVOID>(address), 0, MEM_RELEASE);
    }

    // Roblox string layout: capacity int32 @+0x10, length int32 @+0x18,
    // inline buffer (<16 chars) at the field itself, heap buffer via ptr @+0x0.
    std::string ReadRobloxString(std::uintptr_t address) const {
        if (!IsValid(address)) {
            return std::string();
        }
        const std::int32_t length = Read<std::int32_t>(address + 0x10);
        const std::int32_t capacity = Read<std::int32_t>(address + 0x18);
        if (length <= 0 || length > 0x10000 || capacity < 0 || capacity > 0x10000) {
            return std::string();
        }
        std::uintptr_t bufferAddress = address;
        if (capacity >= 16 || length >= 16) {
            bufferAddress = Read<std::uintptr_t>(address);
            if (!IsValid(bufferAddress)) {
                return std::string();
            }
        }
        std::vector<char> buffer(static_cast<std::size_t>(length) + 1, '\0');
        if (ReadRaw(bufferAddress, buffer.data(), static_cast<std::size_t>(length)) != static_cast<std::size_t>(length)) {
            return std::string();
        }
        return std::string(buffer.data());
    }

    bool WriteRobloxString(std::uintptr_t address, const std::string& value) {
        if (!IsValid(address) || value.size() > 0x10000) {
            return false;
        }
        const std::int32_t length = Read<std::int32_t>(address + 0x10);
        const std::int32_t capacity = Read<std::int32_t>(address + 0x18);
        if (length < 0 || length > 0x10000 || capacity < 0 || capacity > 0x10000) {
            return false;
        }

        std::vector<char> payload(value.size() + 1, '\0');
        if (!value.empty()) {
            std::memcpy(payload.data(), value.data(), value.size());
        }

        if (value.size() < 16) {
            if (WriteRaw(address, payload.data(), payload.size()) != payload.size()) {
                return false;
            }
            const std::int32_t inlineCapacity = 15;
            return Write<std::int32_t>(address + 0x10, static_cast<std::int32_t>(value.size())) &&
                Write<std::int32_t>(address + 0x18, inlineCapacity);
        }

        const std::uintptr_t heapBuffer = Read<std::uintptr_t>(address);
        if (IsValid(heapBuffer) && static_cast<std::size_t>(capacity) >= value.size()) {
            if (WriteRaw(heapBuffer, payload.data(), payload.size()) != payload.size()) {
                return false;
            }
            return Write<std::int32_t>(address + 0x10, static_cast<std::int32_t>(value.size()));
        }

        const std::uintptr_t fresh = Alloc(payload.size(), PAGE_READWRITE);
        if (fresh == 0) {
            return false;
        }
        if (WriteRaw(fresh, payload.data(), payload.size()) != payload.size()) {
            Free(fresh);
            return false;
        }
        if (!Write<std::uintptr_t>(address, fresh)) {
            Free(fresh);
            return false;
        }
        return Write<std::int32_t>(address + 0x10, static_cast<std::int32_t>(value.size())) &&
            Write<std::int32_t>(address + 0x18, static_cast<std::int32_t>(value.size() + 16));
    }

private:
    static DWORD FindRobloxPid() {
        HANDLE snapshot = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
        if (snapshot == INVALID_HANDLE_VALUE) {
            return 0;
        }
        DWORD found = 0;
        PROCESSENTRY32W entry{};
        entry.dwSize = sizeof(entry);
        if (Process32FirstW(snapshot, &entry)) {
            do {
                if (_wcsicmp(entry.szExeFile, L"RobloxPlayerBeta.exe") == 0) {
                    found = entry.th32ProcessID;
                    break;
                }
            } while (Process32NextW(snapshot, &entry));
        }
        CloseHandle(snapshot);
        return found;
    }

    HANDLE handle_ = nullptr;
    DWORD pid_ = 0;
    // Filled on first GetModuleBase call (the getter is const but caches).
    mutable std::uintptr_t moduleBase_ = 0;
};
