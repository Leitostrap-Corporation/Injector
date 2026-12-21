#pragma once

#include <cstdint>
#include <optional>
#include <string>
#include <unordered_map>

namespace fflags {

// flag name (prefix stripped where applicable) -> RVA from the module base
using OffsetMap = std::unordered_map<std::string, std::uintptr_t>;

// Extracts every "constexpr uintptr_t Name = 0xHEX;" from a dumped hpp.
std::optional<OffsetMap> parse_hpp_offsets(const std::string& hpp_text);

// Local cache first, then OFFSETS_SOURCE_URL/<version>/fflags.hpp, then cache.
std::optional<OffsetMap> fetch_offsets(const std::string& version);

} // namespace fflags
