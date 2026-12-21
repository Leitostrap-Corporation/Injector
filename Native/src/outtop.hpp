#pragma once
// %LocalAppData%\Leitostrap\outtop
//
// Plain text report of the fflags the memory method has fixed/applied:
// one "name=value" line per flag, file recreated on every write so a reader
// never sees a half-written list.

#include "driver.hpp"

#include <cstdint>
#include <filesystem>
#include <fstream>
#include <string>
#include <utility>
#include <vector>

namespace leito {
namespace outtop {

	inline std::filesystem::path filePath() {
		const char* local = std::getenv("LOCALAPPDATA");
		std::filesystem::path base = local ? std::filesystem::path(local) : std::filesystem::temp_directory_path();
		return base / "Leitostrap" / "outtop";
	}

	inline std::string sanitize(const std::string& text) {
		std::string clean;
		clean.reserve(text.size());
		for (const char ch : text) {
			if (ch == '\r' || ch == '\n') {
				clean.push_back(' ');
				continue;
			}
			clean.push_back(ch);
		}
		return clean;
	}

	// Overwrites the report with `flags`. Returns true when the file on disk
	// matches what was asked for; false leaves any previous report untouched.
	inline bool write(const std::vector<std::pair<std::string, std::string>>& flags) {
		try {
			const std::filesystem::path target = filePath();
			std::error_code ec;
			std::filesystem::create_directories(target.parent_path(), ec);

			const std::filesystem::path temp = target.string() + ".tmp";
			{
				std::ofstream stream(temp, std::ios::binary | std::ios::trunc);
				if (!stream.is_open()) {
					return false;
				}
				for (const auto& entry : flags) {
					if (entry.first.empty()) {
						continue;
					}
					stream << sanitize(entry.first) << '=' << sanitize(entry.second) << '\n';
				}
				stream.flush();
				if (!stream.good()) {
					return false;
				}
			}

			std::filesystem::rename(temp, target, ec);
			if (ec) {
				std::filesystem::remove(target, ec);
				std::filesystem::rename(temp, target, ec);
				if (ec) {
					return false;
				}
			}
			return true;
		}
		catch (...) {
			return false;
		}
	}

} // namespace outtop
} // namespace leito
