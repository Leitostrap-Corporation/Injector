#pragma once
#include <string>
#include <vector>
#include <utility>
#include <cstddef>
#include <cstdint>
#include <cstdlib>
#include <cstdio>
#include <cmath>
#include <limits>

namespace lsjson {

	constexpr std::size_t kMaxEntries = 65536;
	constexpr std::size_t kMaxKeyLength = 512;
	constexpr std::size_t kMaxValueLength = 65536;
	constexpr int kMaxDepth = 32;

	inline void skipWhitespace(const char*& cursor) {
		while (cursor != nullptr && *cursor != '\0') {
			const char ch = *cursor;
			if (ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n') {
				++cursor;
				continue;
			}
			break;
		}
	}

	inline bool matchLiteral(const char*& cursor, const char* literal) {
		if (cursor == nullptr || literal == nullptr) {
			return false;
		}
		const char* probe = cursor;
		const char* want = literal;
		while (*want != '\0') {
			if (*probe != *want) {
				return false;
			}
			++probe;
			++want;
		}
		cursor = probe;
		return true;
	}

	inline bool appendUtf8(std::string& out, unsigned int codePoint) {
		if (codePoint <= 0x7F) {
			out.push_back(static_cast<char>(codePoint));
			return true;
		}
		if (codePoint <= 0x7FF) {
			out.push_back(static_cast<char>(0xC0 | (codePoint >> 6)));
			out.push_back(static_cast<char>(0x80 | (codePoint & 0x3F)));
			return true;
		}
		if (codePoint >= 0xD800 && codePoint <= 0xDFFF) {
			out.push_back('?');
			return true;
		}
		if (codePoint <= 0xFFFF) {
			out.push_back(static_cast<char>(0xE0 | (codePoint >> 12)));
			out.push_back(static_cast<char>(0x80 | ((codePoint >> 6) & 0x3F)));
			out.push_back(static_cast<char>(0x80 | (codePoint & 0x3F)));
			return true;
		}
		if (codePoint <= 0x10FFFF) {
			out.push_back(static_cast<char>(0xF0 | (codePoint >> 18)));
			out.push_back(static_cast<char>(0x80 | ((codePoint >> 12) & 0x3F)));
			out.push_back(static_cast<char>(0x80 | ((codePoint >> 6) & 0x3F)));
			out.push_back(static_cast<char>(0x80 | (codePoint & 0x3F)));
			return true;
		}
		return false;
	}

	inline int hexValue(char ch) {
		if (ch >= '0' && ch <= '9') {
			return ch - '0';
		}
		if (ch >= 'a' && ch <= 'f') {
			return ch - 'a' + 10;
		}
		if (ch >= 'A' && ch <= 'F') {
			return ch - 'A' + 10;
		}
		return -1;
	}

	inline bool parseJsonString(const char*& cursor, std::string& out) {
		out.clear();
		if (cursor == nullptr || *cursor != '"') {
			return false;
		}
		++cursor;

		while (*cursor != '\0') {
			const char ch = *cursor;
			if (ch == '"') {
				++cursor;
				return true;
			}
			if (ch == '\\') {
				++cursor;
				switch (*cursor) {
				case '"': out.push_back('"'); ++cursor; break;
				case '\\': out.push_back('\\'); ++cursor; break;
				case '/': out.push_back('/'); ++cursor; break;
				case 'b': out.push_back('\b'); ++cursor; break;
				case 'f': out.push_back('\f'); ++cursor; break;
				case 'n': out.push_back('\n'); ++cursor; break;
				case 'r': out.push_back('\r'); ++cursor; break;
				case 't': out.push_back('\t'); ++cursor; break;
				case 'u': {
					++cursor;
					unsigned int codePoint = 0;
					for (int index = 0; index < 4; ++index) {
						const int value = hexValue(cursor[index]);
						if (value < 0) {
							return false;
						}
						codePoint = (codePoint << 4) | static_cast<unsigned int>(value);
					}
					cursor += 4;
					if (codePoint >= 0xD800 && codePoint <= 0xDBFF && cursor[0] == '\\' && cursor[1] == 'u') {
						unsigned int low = 0;
						bool valid = true;
						for (int index = 0; index < 4; ++index) {
							const int value = hexValue(cursor[2 + index]);
							if (value < 0) {
								valid = false;
								break;
							}
							low = (low << 4) | static_cast<unsigned int>(value);
						}
						if (valid && low >= 0xDC00 && low <= 0xDFFF) {
							const unsigned int combined = 0x10000u + ((codePoint - 0xD800u) << 10) + (low - 0xDC00u);
							appendUtf8(out, combined);
							cursor += 6;
							break;
						}
					}
					appendUtf8(out, codePoint);
					break;
				}
				case '\0':
					return false;
				default:
					out.push_back(*cursor);
					++cursor;
					break;
				}
				if (out.size() > kMaxValueLength) {
					return false;
				}
				continue;
			}
			out.push_back(ch);
			++cursor;
			if (out.size() > kMaxValueLength) {
				return false;
			}
		}
		return false;
	}

	inline bool skipValue(const char*& cursor, int depth);

	inline bool skipContainer(const char*& cursor, int depth, char open, char close) {
		if (cursor == nullptr || *cursor != open || depth >= kMaxDepth) {
			return false;
		}
		++cursor;
		skipWhitespace(cursor);
		if (*cursor == close) {
			++cursor;
			return true;
		}

		while (*cursor != '\0') {
			skipWhitespace(cursor);
			if (*cursor == close) {
				++cursor;
				return true;
			}
			if (open == '{') {
				std::string key;
				if (!parseJsonString(cursor, key)) {
					return false;
				}
				skipWhitespace(cursor);
				if (*cursor != ':') {
					return false;
				}
				++cursor;
				skipWhitespace(cursor);
				if (!skipValue(cursor, depth + 1)) {
					return false;
				}
			}
			else {
				if (!skipValue(cursor, depth + 1)) {
					return false;
				}
			}
			skipWhitespace(cursor);
			if (*cursor == ',') {
				++cursor;
				continue;
			}
			if (*cursor == close) {
				++cursor;
				return true;
			}
			return false;
		}
		return false;
	}

	inline bool skipValue(const char*& cursor, int depth) {
		if (cursor == nullptr || depth > kMaxDepth) {
			return false;
		}
		skipWhitespace(cursor);
		switch (*cursor) {
		case '"': {
			std::string ignored;
			return parseJsonString(cursor, ignored);
		}
		case '{':
			return skipContainer(cursor, depth, '{', '}');
		case '[':
			return skipContainer(cursor, depth, '[', ']');
		case '\0':
			return false;
		default:
			break;
		}

		bool consumed = false;
		while (*cursor != '\0') {
			const char ch = *cursor;
			if (ch == ',' || ch == '}' || ch == ']' || ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n') {
				break;
			}
			++cursor;
			consumed = true;
		}
		return consumed;
	}

	inline bool parseScalarText(const char*& cursor, std::string& out) {
		out.clear();
		skipWhitespace(cursor);
		if (cursor == nullptr || *cursor == '\0') {
			return false;
		}
		if (*cursor == '"') {
			return parseJsonString(cursor, out);
		}
		if (*cursor == '{' || *cursor == '[') {
			if (!skipValue(cursor, 1)) {
				return false;
			}
			return true;
		}

		const char* start = cursor;
		while (*cursor != '\0') {
			const char ch = *cursor;
			if (ch == ',' || ch == '}' || ch == ']' || ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n') {
				break;
			}
			++cursor;
		}
		const std::size_t length = static_cast<std::size_t>(cursor - start);
		if (length == 0 || length > kMaxValueLength) {
			return false;
		}
		out.assign(start, length);
		return true;
	}

	struct Entry {
		std::string key;
		std::string value;
	};

	inline bool parseFlatObject(const char* text, std::vector<Entry>& out) {
		out.clear();
		if (text == nullptr) {
			return false;
		}

		const char* cursor = text;
		skipWhitespace(cursor);
		if (*cursor != '{') {
			return false;
		}
		++cursor;
		skipWhitespace(cursor);
		if (*cursor == '}') {
			return true;
		}

		while (*cursor != '\0') {
			skipWhitespace(cursor);
			if (*cursor == '}') {
				++cursor;
				return true;
			}

			std::string key;
			if (!parseJsonString(cursor, key)) {
				return false;
			}
			skipWhitespace(cursor);
			if (*cursor != ':') {
				return false;
			}
			++cursor;

			std::string value;
			if (!parseScalarText(cursor, value)) {
				return false;
			}

			if (!key.empty() && key.size() <= kMaxKeyLength) {
				out.push_back(Entry{ key, value });
				if (out.size() > kMaxEntries) {
					return false;
				}
			}

			skipWhitespace(cursor);
			if (*cursor == ',') {
				++cursor;
				continue;
			}
			if (*cursor == '}') {
				++cursor;
				return true;
			}
			return false;
		}
		return false;
	}

	inline bool parseFlexible(const char* text, std::vector<Entry>& out) {
		out.clear();
		if (text == nullptr) {
			return false;
		}

		const char* cursor = text;
		skipWhitespace(cursor);

		if (*cursor == '{') {
			return parseFlatObject(text, out);
		}

		if (*cursor != '[') {
			return false;
		}
		++cursor;
		skipWhitespace(cursor);
		if (*cursor == ']') {
			return true;
		}

		while (*cursor != '\0') {
			skipWhitespace(cursor);
			if (*cursor == ']') {
				++cursor;
				return true;
			}

			std::string item;
			if (!parseJsonString(cursor, item)) {
				return false;
			}

			const std::size_t separator = item.find('=');
			if (separator != std::string::npos && separator > 0) {
				std::string key = item.substr(0, separator);
				std::string value = item.substr(separator + 1);
				if (key.size() <= kMaxKeyLength) {
					out.push_back(Entry{ key, value });
				}
			}
			else if (!item.empty()) {
				out.push_back(Entry{ item, std::string() });
			}

			if (out.size() > kMaxEntries) {
				return false;
			}

			skipWhitespace(cursor);
			if (*cursor == ',') {
				++cursor;
				continue;
			}
			if (*cursor == ']') {
				++cursor;
				return true;
			}
			return false;
		}
		return false;
	}

	inline std::string trim(const std::string& text) {
		std::size_t start = 0;
		std::size_t end = text.size();
		while (start < end) {
			const char ch = text[start];
			if (ch != ' ' && ch != '\t' && ch != '\r' && ch != '\n') {
				break;
			}
			++start;
		}
		while (end > start) {
			const char ch = text[end - 1];
			if (ch != ' ' && ch != '\t' && ch != '\r' && ch != '\n') {
				break;
			}
			--end;
		}
		return text.substr(start, end - start);
	}

	inline std::string toLower(const std::string& text) {
		std::string result = text;
		for (char& ch : result) {
			if (ch >= 'A' && ch <= 'Z') {
				ch = static_cast<char>(ch - 'A' + 'a');
			}
		}
		return result;
	}

	inline bool parseUnsigned(const std::string& text, unsigned long long& out) {
		out = 0;
		const std::string trimmed = trim(text);
		if (trimmed.empty()) {
			return false;
		}

		std::size_t index = 0;
		int base = 10;
		if (trimmed.size() > 2 && trimmed[0] == '0' && (trimmed[1] == 'x' || trimmed[1] == 'X')) {
			base = 16;
			index = 2;
		}
		if (index >= trimmed.size()) {
			return false;
		}

		unsigned long long value = 0;
		bool any = false;
		for (; index < trimmed.size(); ++index) {
			const char ch = trimmed[index];
			if (ch == '_' || ch == '\'') {
				continue;
			}
			int digit = -1;
			if (ch >= '0' && ch <= '9') {
				digit = ch - '0';
			}
			else if (base == 16 && ch >= 'a' && ch <= 'f') {
				digit = ch - 'a' + 10;
			}
			else if (base == 16 && ch >= 'A' && ch <= 'F') {
				digit = ch - 'A' + 10;
			}
			else {
				return false;
			}
			if (digit >= base) {
				return false;
			}
			const unsigned long long next = value * static_cast<unsigned long long>(base) + static_cast<unsigned long long>(digit);
			if (next < value) {
				return false;
			}
			value = next;
			any = true;
		}

		if (!any) {
			return false;
		}
		out = value;
		return true;
	}

	inline bool parseSigned(const std::string& text, long long& out) {
		out = 0;
		const std::string trimmed = trim(text);
		if (trimmed.empty()) {
			return false;
		}

		bool negative = false;
		std::size_t index = 0;
		if (trimmed[0] == '-' || trimmed[0] == '+') {
			negative = trimmed[0] == '-';
			index = 1;
		}
		if (index >= trimmed.size()) {
			return false;
		}

		int base = 10;
		if (trimmed.size() > index + 2 && trimmed[index] == '0' && (trimmed[index + 1] == 'x' || trimmed[index + 1] == 'X')) {
			base = 16;
			index += 2;
		}
		if (index >= trimmed.size()) {
			return false;
		}

		unsigned long long magnitude = 0;
		bool any = false;
		for (; index < trimmed.size(); ++index) {
			const char ch = trimmed[index];
			if (ch == '_' || ch == '\'') {
				continue;
			}
			int digit = -1;
			if (ch >= '0' && ch <= '9') {
				digit = ch - '0';
			}
			else if (base == 16 && ch >= 'a' && ch <= 'f') {
				digit = ch - 'a' + 10;
			}
			else if (base == 16 && ch >= 'A' && ch <= 'F') {
				digit = ch - 'A' + 10;
			}
			else {
				return false;
			}
			if (digit >= base) {
				return false;
			}
			magnitude = magnitude * static_cast<unsigned long long>(base) + static_cast<unsigned long long>(digit);
			any = true;
		}

		if (!any) {
			return false;
		}
		if (negative) {
			out = -static_cast<long long>(magnitude);
		}
		else {
			out = static_cast<long long>(magnitude);
		}
		return true;
	}

	inline bool parseDouble(const std::string& text, double& out) {
		out = 0.0;
		const std::string trimmed = trim(text);
		if (trimmed.empty() || trimmed.size() > 64) {
			return false;
		}
		const std::string lower = toLower(trimmed);
		if (lower == "true" || lower == "false" || lower == "null") {
			return false;
		}

		char* end = nullptr;
		const double value = std::strtod(trimmed.c_str(), &end);
		if (end == trimmed.c_str()) {
			return false;
		}
		while (end != nullptr && *end != '\0') {
			const char ch = *end;
			if (ch != ' ' && ch != '\t' && ch != '\r' && ch != '\n') {
				return false;
			}
			++end;
		}
		if (std::isnan(value) || std::isinf(value)) {
			return false;
		}
		out = value;
		return true;
	}

	inline bool parseBool(const std::string& text, bool& out) {
		out = false;
		const std::string lower = toLower(trim(text));
		if (lower == "true" || lower == "1" || lower == "yes" || lower == "on") {
			out = true;
			return true;
		}
		if (lower == "false" || lower == "0" || lower == "no" || lower == "off") {
			out = false;
			return true;
		}
		return false;
	}

	inline std::string escapeJson(const std::string& text) {
		std::string out;
		out.reserve(text.size() + 8);
		for (const char ch : text) {
			switch (ch) {
			case '"': out.append("\\\""); break;
			case '\\': out.append("\\\\"); break;
			case '\b': out.append("\\b"); break;
			case '\f': out.append("\\f"); break;
			case '\n': out.append("\\n"); break;
			case '\r': out.append("\\r"); break;
			case '\t': out.append("\\t"); break;
			default:
				if (static_cast<unsigned char>(ch) < 0x20) {
					char buffer[8]{};
					std::snprintf(buffer, sizeof(buffer), "\\u%04x", static_cast<unsigned int>(static_cast<unsigned char>(ch)));
					out.append(buffer);
				}
				else {
					out.push_back(ch);
				}
				break;
			}
		}
		return out;
	}

	inline std::string hexPointer(unsigned long long value) {
		char buffer[32]{};
		std::snprintf(buffer, sizeof(buffer), "0x%llx", value);
		return std::string(buffer);
	}

}
