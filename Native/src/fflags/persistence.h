#pragma once

#include <string>
#include <unordered_map>

namespace fflags {

void save_flags(const std::unordered_map<std::string, std::string>& flags);
std::unordered_map<std::string, std::string> load_flags();

} // namespace fflags
