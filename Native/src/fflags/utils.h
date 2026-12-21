#pragma once

#include <string>

namespace fflags {

// GET helper over WinHTTP. Returns an empty string on any failure, a non-200
// status, or a transport error. timeout_ms bounds connect/read/response waits.
std::string http_get(const std::string& url, int timeout_ms = 15000);

} // namespace fflags
