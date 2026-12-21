#pragma once

// Minimal configuration surface for the fflags kit.
// Values are consumed by main.cpp / flags.cpp / offsets.cpp / persistence.cpp.

#include <cstdlib>
#include <filesystem>
#include <string>

namespace fflags {

inline constexpr const char* APP_NAME = "FflagsLite";
inline constexpr const char* VERSION = "1.0.0";
inline constexpr const char* AUTHOR = "fflags";
inline constexpr const wchar_t* MUTEX_NAME = L"FflagsLiteMutex";

// Poll interval used by monitor_thread() in main.cpp.
inline constexpr unsigned long MONITOR_POLL_MS = 750;

// Remote version probe (trimmed of trailing CR/LF before comparison).
inline constexpr const char* VERSION_CHECK_URL =
    "https://raw.githubusercontent.com/fflags/fflags/main/latest_version.txt";

// Base URL for the per-version fflags.hpp dump; fetch_offsets() appends
// "/<version>/fflags.hpp".
inline constexpr const char* OFFSETS_SOURCE_URL =
    "https://YOUR_PROJECT.supabase.co/storage/v1/object/public/raw";

// %LOCALAPPDATA%\fflags\flags.json
inline std::filesystem::path get_flags_file() {
    const char* local = std::getenv("LOCALAPPDATA");
    std::filesystem::path base = local ? std::filesystem::path(local) : std::filesystem::temp_directory_path();
    return base / "fflags" / "flags.json";
}

// %LOCALAPPDATA%\fflags\offsets\ (cache of fetched offset dumps)
inline std::filesystem::path get_offsets_dir() {
    const char* local = std::getenv("LOCALAPPDATA");
    std::filesystem::path base = local ? std::filesystem::path(local) : std::filesystem::temp_directory_path();
    return base / "fflags" / "offsets";
}

} // namespace fflags
