#include "fflags/roblox.h"
#include <windows.h>
#include <tlhelp32.h>
#include <psapi.h>
#include <winreg.h>
#include <regex>

namespace fflags {

std::optional<std::string> extract_version_hash(const std::string& name) {
    std::regex pat(R"(version-([a-f0-9]{16}))");
    std::smatch m;
    if (std::regex_search(name, m, pat))
        return m.str(0);
    return std::nullopt;
}

std::optional<uint32_t> find_roblox_pid() {
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return std::nullopt;

    PROCESSENTRY32W pe{};
    pe.dwSize = sizeof(pe);

    if (Process32FirstW(snap, &pe)) {
        do {
            if (_wcsicmp(pe.szExeFile, L"RobloxPlayerBeta.exe") == 0) {
                CloseHandle(snap);
                return pe.th32ProcessID;
            }
        } while (Process32NextW(snap, &pe));
    }

    CloseHandle(snap);
    return std::nullopt;
}

std::optional<std::filesystem::path> find_roblox_version_folder() {
    // Try registry first
    HKEY key;
    if (RegOpenKeyExW(HKEY_CURRENT_USER,
        L"Software\\Roblox\\Environments\\roblox-player",
        0, KEY_READ, &key) == ERROR_SUCCESS) {
        wchar_t buf[256]{};
        DWORD buf_size = sizeof(buf);
        DWORD type = 0;
        if (RegQueryValueExW(key, L"VersionFolder", nullptr, &type,
            reinterpret_cast<LPBYTE>(buf), &buf_size) == ERROR_SUCCESS) {
            RegCloseKey(key);
            auto appdata = std::getenv("LOCALAPPDATA");
            if (appdata) {
                auto path = std::filesystem::path(appdata) / "Roblox" / "Versions" / buf;
                if (std::filesystem::exists(path))
                    return path;
            }
        } else {
            RegCloseKey(key);
        }
    }

    // Fallback: scan Versions directory
    auto appdata = std::getenv("LOCALAPPDATA");
    if (!appdata) return std::nullopt;

    auto versions_dir = std::filesystem::path(appdata) / "Roblox" / "Versions";
    if (!std::filesystem::exists(versions_dir)) return std::nullopt;

    for (auto& entry : std::filesystem::directory_iterator(versions_dir)) {
        if (!entry.is_directory()) continue;
        auto name = entry.path().filename().string();
        if (extract_version_hash(name)) {
            auto exe = entry.path() / "RobloxPlayerBeta.exe";
            if (std::filesystem::exists(exe))
                return entry.path();
        }
    }

    return std::nullopt;
}

std::optional<std::string> get_roblox_version_string() {
    auto folder = find_roblox_version_folder();
    if (!folder) return std::nullopt;
    auto name = folder->filename().string();
    auto hash = extract_version_hash(name);
    if (hash)
        return *hash;
    return std::nullopt;
}

} // namespace fflags
