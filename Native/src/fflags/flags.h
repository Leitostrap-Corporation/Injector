#pragma once

#include "fflags/offsets.h"
#include "fflags/memory.h"

#include <cstdint>
#include <string>
#include <unordered_map>
#include <vector>

namespace fflags {

struct InjectResult {
    int success = 0;
    int failed = 0;
    std::vector<std::string> errors;
};

// Drops the leading FFlag/DFInt/SFInt/... qualifier so the name matches the
// key style used by the offset dump.
inline std::string clean_flag_prefix(const std::string& name) {
    static const char* kPrefixes[] = {
        "SDFFlag", "DFFlag", "SFFlag", "FFlag",
        "SDFString", "DFString", "SFString", "FString",
        "SDFInt", "DFInt", "SFInt", "FInt",
        "SDFFloat", "DFFloat", "SFFloat", "FFloat",
        "SDFDouble", "DFDouble", "SFDouble", "FDouble",
        "DFLog", "FLog", "DFVariable", "FVariable",
        "Flag", "Int", "Float", "Double", "String", "Log", "Variable"
    };
    for (const char* prefix : kPrefixes) {
        const std::size_t len = std::char_traits<char>::length(prefix);
        if (name.size() > len && name.compare(0, len, prefix) == 0) {
            return name.substr(len);
        }
    }
    return name;
}

// Writes every flag whose offset is present in `offsets` into `pm`.
InjectResult inject_flags(
    ProcessMemory& pm,
    const OffsetMap& offsets,
    const std::unordered_map<std::string, std::string>& flags);

} // namespace fflags
