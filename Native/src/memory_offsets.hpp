#pragma once
#include "driver.hpp"
#include "json.hpp"
#include <string>
#include <vector>
#include <array>
#include <unordered_map>
#include <unordered_set>
#include <mutex>
#include <atomic>
#include <cstdint>
#include <cstring>
#include <cmath>
#include <cstdio>
#include <limits>

namespace leito {

	constexpr std::uint64_t kFnv64Basis = 0xcbf29ce484222325ull;
	constexpr std::uint64_t kFnv64Prime = 0x100000001b3ull;
	constexpr std::uint32_t kFnv32Basis = 0x811C9DC5u;
	constexpr std::uint32_t kFnv32Prime = 0x01000193u;

	constexpr std::int32_t kValuePointerOffset = 0xC0;
	constexpr std::int32_t kMapEndOffset = 0x00;
	constexpr std::int32_t kMapListOffset = 0x10;
	constexpr std::int32_t kMapMaskOffset = 0x28;
	constexpr std::int32_t kEntryNextOffset = 0x08;
	constexpr std::int32_t kEntryStringOffset = 0x10;
	constexpr std::int32_t kEntryGetterSetterOffset = 0x30;
	constexpr std::int32_t kStringSizeOffset = 0x10;
	constexpr std::int32_t kStringAllocationOffset = 0x18;
	constexpr std::int32_t kNodeReadSize = 0xD0;
	constexpr std::int32_t kEntryReadSize = 64;
	constexpr std::size_t kMaxBucketChain = 128;
	constexpr std::size_t kMaxFlagName = 256;
	constexpr std::size_t kMaxPointerCache = 65536;
	constexpr std::size_t kMaxHashCache = 32768;
	constexpr std::size_t kPatternReadChunk = 0x10000;
	constexpr std::uint64_t kPatternScanLimit = 0x2000000ull;

	enum class FlagType {
		Boolean,
		Integer,
		Float,
		String
	};

	inline const char* flagTypeName(FlagType type) {
		switch (type) {
		case FlagType::Boolean: return "bool";
		case FlagType::Integer: return "int";
		case FlagType::Float: return "float";
		case FlagType::String: return "string";
		default: return "string";
		}
	}

	struct ParsedFlag {
		std::string cleanName;
		FlagType type = FlagType::String;
		bool booleanValue = false;
		std::int32_t intValue = 0;
		float floatValue = 0.0f;
		std::string stringValue;
	};

	struct InjectionResult {
		int applied = 0;
		int failed = 0;
	};

	inline float bitsToFloat(std::uint32_t bits) {
		float value = 0.0f;
		std::memcpy(&value, &bits, sizeof(value));
		return value;
	}

	inline std::uint32_t floatToBits(float value) {
		std::uint32_t bits = 0;
		std::memcpy(&bits, &value, sizeof(bits));
		return bits;
	}

	class MemoryOffsets {
	public:
		static MemoryOffsets& instance() {
			static MemoryOffsets offsets;
			return offsets;
		}

		MemoryOffsets(const MemoryOffsets&) = delete;
		MemoryOffsets& operator=(const MemoryOffsets&) = delete;

		bool attach(DWORD explicitPid = 0) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);

			const DWORD targetPid = explicitPid != 0 ? explicitPid : findProcessIdByName(kProcessName);
			if (targetPid == 0) {
				setLastError("RobloxPlayerBeta.exe not running");
				logMessage(LogLevel::Warning, "attach failed: target process not found");
				return false;
			}

			if (isAttachedLocked() && pid_ == targetPid) {
				if (singleton_ == 0) {
					findSingletonLocked();
				}
				if (mapMask_ == 0 || mapList_ == 0) {
					getMapHeaderLocked();
				}
				return handle_.valid();
			}

			detachLocked();

			HANDLE rawHandle = nullptr;
			if (!ntOpenProcess(targetPid, rawHandle)) {
				setLastError("OpenProcess failed");
				logMessage(LogLevel::Error, "attach failed: could not open process handle");
				return false;
			}

			handle_.reset(rawHandle);
			pid_ = targetPid;

			std::uint64_t base = 0;
			std::uint64_t size = 0;
			for (int attempt = 0; attempt < 10; ++attempt) {
				if (findModule(pid_, kProcessName, base, size)) {
					moduleBase_ = base;
					moduleSize_ = size;
					break;
				}
				std::this_thread::sleep_for(std::chrono::milliseconds(150));
			}

			if (moduleBase_ == 0) {
				setLastError("module base unresolved");
				logMessage(LogLevel::Error, "attach failed: module base unresolved");
				detachLocked();
				return false;
			}

			for (int attempt = 0; attempt < 3 && singleton_ == 0; ++attempt) {
				findSingletonLocked();
				if (singleton_ == 0) {
					std::this_thread::sleep_for(std::chrono::milliseconds(200));
				}
			}

			if (!getMapHeaderLocked()) {
				logMessage(LogLevel::Warning, "attach: flag map header unavailable, will retry on demand");
			}

			logMessage(LogLevel::Info,
				std::string("attached pid=") + std::to_string(pid_) +
				" base=" + lsjson::hexPointer(moduleBase_) +
				" singleton=" + lsjson::hexPointer(singleton_) +
				" mask=" + lsjson::hexPointer(mapMask_));

			setLastError(std::string());
			return true;
		}

		void detach() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			detachLocked();
		}

		bool isAttached() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return isAttachedLocked();
		}

		DWORD processId() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return pid_;
		}

		std::uint64_t moduleBase() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return moduleBase_;
		}

		std::uint64_t singleton() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return singleton_;
		}

		void setOffset(const std::string& key, std::uint64_t value) {
			if (key.empty() || key.size() > lsjson::kMaxKeyLength) {
				return;
			}
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			offsets_[key] = value;
		}

		void mergeOffsets(const std::vector<std::pair<std::string, std::uint64_t>>& entries) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			for (const auto& entry : entries) {
				if (entry.first.empty() || entry.first.size() > lsjson::kMaxKeyLength) {
					continue;
				}
				offsets_[entry.first] = entry.second;
			}
			unresolvedCache_.clear();
		}

		std::size_t offsetCount() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return offsets_.size();
		}

		std::int32_t expectedInt32(const std::string& value) {
			const std::string lower = lsjson::toLower(lsjson::trim(value));
			if (lower == "true" || lower == "1" || lower == "yes") {
				return 1;
			}
			if (lower == "false" || lower == "0" || lower == "no") {
				return 0;
			}

			std::int32_t parsed = 0;
			if (tryParseInt32(lower, parsed)) {
				return parsed;
			}

			double asDouble = 0.0;
			if (lsjson::parseDouble(lower, asDouble)) {
				if (asDouble > static_cast<double>(std::numeric_limits<std::int32_t>::max())) {
					return std::numeric_limits<std::int32_t>::max();
				}
				if (asDouble < static_cast<double>(std::numeric_limits<std::int32_t>::min())) {
					return std::numeric_limits<std::int32_t>::min();
				}
				return static_cast<std::int32_t>(asDouble);
			}
			return 0;
		}

		bool expectedRawValue(const std::string& value, std::int32_t& expected) {
			expected = 0;
			const std::string trimmed = lsjson::trim(value);
			if (trimmed.empty()) {
				return false;
			}
			const std::string lower = lsjson::toLower(trimmed);
			if (lower == "true" || lower == "1" || lower == "yes") {
				expected = 1;
				return true;
			}
			if (lower == "false" || lower == "0" || lower == "no") {
				expected = 0;
				return true;
			}

			std::int32_t asInt = 0;
			if (tryParseInt32(trimmed, asInt)) {
				expected = asInt;
				return true;
			}

			double asDouble = 0.0;
			if (lsjson::parseDouble(trimmed, asDouble)) {
				const float asFloat = static_cast<float>(asDouble);
				expected = static_cast<std::int32_t>(floatToBits(asFloat));
				return true;
			}
			return false;
		}

		uint64_t fnv1a64(const std::string& text) {
			{
				std::lock_guard<std::recursive_mutex> guard(mutex_);
				const auto cached = hashCache_.find(text);
				if (cached != hashCache_.end()) {
					return cached->second;
				}
			}

			std::uint64_t hash = kFnv64Basis;
			for (const char ch : text) {
				hash ^= static_cast<std::uint64_t>(static_cast<unsigned char>(ch));
				hash *= kFnv64Prime;
			}

			std::lock_guard<std::recursive_mutex> guard(mutex_);
			if (hashCache_.size() >= kMaxHashCache) {
				hashCache_.clear();
			}
			hashCache_[text] = hash;
			return hash;
		}

		std::uint32_t fnv1a32(const std::string& text) {
			const std::wstring wide = toWide(text);
			std::uint32_t hash = kFnv32Basis;
			for (const wchar_t ch : wide) {
				hash ^= static_cast<std::uint32_t>(ch) & 0xFFFFu;
				hash *= kFnv32Prime;
			}
			return hash;
		}

		std::string cleanFlagPrefix(const std::string& name) {
			const auto& table = flagPrefixTable();
			std::size_t bestLength = 0;
			for (const auto& entry : table) {
				if (entry.first.size() <= bestLength || entry.first.size() > name.size()) {
					continue;
				}
				if (name.compare(0, entry.first.size(), entry.first) == 0) {
					bestLength = entry.first.size();
				}
			}
			if (bestLength == 0) {
				return name;
			}
			return name.substr(bestLength);
		}

		ParsedFlag parseFlag(const std::string& key, const std::string& value) {
			ParsedFlag parsed;
			const std::string trimmed = lsjson::trim(value);
			parsed.cleanName = cleanFlagPrefix(key);

			const std::string lowerValue = lsjson::toLower(trimmed);
			if (startsWith(key, "FFlag") || startsWith(key, "DFFlag") || startsWith(key, "SFFlag") || startsWith(key, "SDFFlag")) {
				parsed.type = FlagType::Boolean;
				parsed.booleanValue = (lowerValue == "true" || lowerValue == "1" || lowerValue == "yes");
				return parsed;
			}

			if (startsWith(key, "FInt") || startsWith(key, "DFInt") || startsWith(key, "FLog") || startsWith(key, "DFLog") ||
				startsWith(key, "SFInt") || startsWith(key, "SDFInt")) {
				parsed.type = FlagType::Integer;
				std::int32_t intValue = 0;
				if (tryParseInt32(trimmed, intValue)) {
					parsed.intValue = intValue;
					return parsed;
				}
				double asDouble = 0.0;
				if (lsjson::parseDouble(trimmed, asDouble)) {
					parsed.intValue = clampToInt32(asDouble);
				}
				return parsed;
			}

			if (startsWith(key, "FString") || startsWith(key, "DFString") || startsWith(key, "SFString") || startsWith(key, "SDFString")) {
				parsed.type = FlagType::String;
				parsed.stringValue = trimmed;
				return parsed;
			}

			if (startsWith(key, "FFloat") || startsWith(key, "DFFloat") || startsWith(key, "SFFloat") || startsWith(key, "SDFFloat") ||
				startsWith(key, "FDouble") || startsWith(key, "DFDouble") || startsWith(key, "SFDouble") || startsWith(key, "SDFDouble")) {
				parsed.type = FlagType::Float;
				double asDouble = 0.0;
				if (lsjson::parseDouble(trimmed, asDouble)) {
					parsed.floatValue = static_cast<float>(asDouble);
				}
				return parsed;
			}

			bool asBool = false;
			if (lsjson::parseBool(trimmed, asBool)) {
				parsed.type = FlagType::Boolean;
				parsed.booleanValue = asBool;
				return parsed;
			}

			std::int32_t asInt = 0;
			if (tryParseInt32(trimmed, asInt)) {
				parsed.type = FlagType::Integer;
				parsed.intValue = asInt;
				return parsed;
			}

			double asDouble = 0.0;
			if (lsjson::parseDouble(trimmed, asDouble)) {
				parsed.type = FlagType::Float;
				parsed.floatValue = static_cast<float>(asDouble);
				return parsed;
			}

			parsed.type = FlagType::String;
			parsed.stringValue = trimmed;
			return parsed;
		}

		bool writeFlagSafe(const std::string& key, const std::string& value, bool preferOffsetless) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			if (key.empty() || key.size() > lsjson::kMaxKeyLength) {
				setLastError("invalid flag name");
				return false;
			}
			if (!isAttachedLocked()) {
				setLastError("not attached");
				return false;
			}

			const ParsedFlag parsed = parseFlag(key, value);

			bool written = false;
			if (preferOffsetless) {
				written = writeHashmapLocked(key, parsed.cleanName, parsed, value);
				if (!written) {
					written = writeViaOffsetLocked(key, parsed.cleanName, parsed);
				}
			}
			else {
				written = writeViaOffsetLocked(key, parsed.cleanName, parsed);
				if (!written) {
					written = writeHashmapLocked(key, parsed.cleanName, parsed, value);
				}
			}

			if (written) {
				applied_.fetch_add(1, std::memory_order_relaxed);
				setLastError(std::string());
			}
			else {
				setLastError("write failed for " + key);
			}
			return written;
		}

		InjectionResult injectFlags(const std::vector<std::pair<std::string, std::string>>& flags) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			InjectionResult result;
			if (!isAttachedLocked() || offsets_.empty() || moduleBase_ == 0) {
				setLastError("offset injection unavailable");
				return result;
			}

			for (const auto& entry : flags) {
				if (entry.first.empty()) {
					++result.failed;
					continue;
				}

				const std::string clean = cleanFlagPrefix(entry.first);
				std::uint64_t offsetValue = 0;
				bool haveOffset = false;
				const auto direct = offsets_.find(clean);
				if (direct != offsets_.end()) {
					offsetValue = direct->second;
					haveOffset = true;
				}
				else {
					const auto original = offsets_.find(entry.first);
					if (original != offsets_.end()) {
						offsetValue = original->second;
						haveOffset = true;
					}
				}

				if (!haveOffset) {
					++result.failed;
					continue;
				}

				const std::uint64_t address = moduleBase_ + offsetValue;
				std::int32_t raw = 0;
				if (!expectedRawValue(entry.second, raw)) {
					++result.failed;
					continue;
				}

				if (writeOffsetRawLocked(address, raw)) {
					++result.applied;
					applied_.fetch_add(1, std::memory_order_relaxed);
				}
				else {
					++result.failed;
				}
			}

			if (result.applied == 0 && result.failed > 0) {
				setLastError("no offsets applied");
			}
			return result;
		}

		bool applyFlag(const std::string& name, const std::string& value) {
			return writeFlagSafe(name, value, false);
		}

		bool findFlag(std::uint64_t& addressOut, const std::string& name) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			addressOut = 0;
			if (!isAttachedLocked() || name.empty() || name.size() > kMaxFlagName) {
				return false;
			}
			addressOut = findFlagLocked(name);
			return addressOut != 0;
		}

		bool readInt32(std::uint64_t address, std::int32_t& valueOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			valueOut = 0;
			if (!isAttachedLocked() || !isValidUserPointer(address)) {
				return false;
			}
			return readMemory(address, &valueOut, sizeof(valueOut));
		}

		bool readUInt8(std::uint64_t address, std::uint8_t& valueOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			valueOut = 0;
			if (!isAttachedLocked() || !isValidUserPointer(address)) {
				return false;
			}
			return readMemory(address, &valueOut, sizeof(valueOut));
		}

		bool readUInt64(std::uint64_t address, std::uint64_t& valueOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			valueOut = 0;
			if (!isAttachedLocked() || !isValidUserPointer(address)) {
				return false;
			}
			return readMemory(address, &valueOut, sizeof(valueOut));
		}

		bool readFloat(std::uint64_t address, float& valueOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			valueOut = 0.0f;
			if (!isAttachedLocked() || !isValidUserPointer(address)) {
				return false;
			}
			return readMemory(address, &valueOut, sizeof(valueOut));
		}

		bool readRobloxString(std::uint64_t address, std::string& out) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			out.clear();
			if (!isAttachedLocked() || !isValidUserPointer(address)) {
				return false;
			}
			std::uint8_t raw[32]{};
			if (!readMemory(address, raw, sizeof(raw))) {
				return false;
			}
			std::int32_t length = 0;
			std::int32_t capacity = 0;
			std::memcpy(&length, raw + 0x10, sizeof(length));
			std::memcpy(&capacity, raw + 0x18, sizeof(capacity));
			if (length <= 0 || length > 0x4000 || capacity < 0 || capacity > 0x10000) {
				return false;
			}
			std::uint64_t bufAddr = address;
			if (capacity >= 16 || length >= 16) {
				std::memcpy(&bufAddr, raw, sizeof(bufAddr));
				if (!isValidUserPointer(bufAddr)) {
					return false;
				}
			}
			std::vector<char> buf(static_cast<std::size_t>(length) + 1, '\0');
			if (!readMemory(bufAddr, buf.data(), static_cast<std::size_t>(length))) {
				return false;
			}
			out.assign(buf.data());
			return true;
		}

		bool writeOffsetBool(std::uint64_t address, bool value) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return writeOffsetBoolLocked(address, value);
		}

		bool verifyAndReapply(const std::string& key, const std::string& value, bool& changedOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			changedOut = false;
			if (!isAttachedLocked() || key.empty() || key.size() > lsjson::kMaxKeyLength) {
				return false;
			}
			const ParsedFlag parsed = parseFlag(key, value);
			std::uint64_t offsetValue = 0;
			if (offsetLookup(key, offsetValue)) {
				const std::uint64_t address = moduleBase_ + offsetValue;
				if (!isValidUserPointer(address)) {
					return false;
				}
				if (parsed.type == FlagType::Boolean) {
					std::uint8_t cur = 0;
					if (!readMemory(address, &cur, sizeof(cur))) {
						return false;
					}
					const std::uint8_t want = parsed.booleanValue ? 1u : 0u;
					if ((cur != 0) == (want != 0)) {
						return true;
					}
					if (writeOffsetBoolLocked(address, parsed.booleanValue)) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
					return false;
				}
				if (parsed.type == FlagType::Integer) {
					std::int32_t cur = 0;
					if (!readMemory(address, &cur, sizeof(cur))) {
						return false;
					}
					if (cur == parsed.intValue) {
						return true;
					}
					if (writeOffsetRawLocked(address, parsed.intValue)) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
					return false;
				}
				if (parsed.type == FlagType::Float) {
					std::int32_t cur = 0;
					if (!readMemory(address, &cur, sizeof(cur))) {
						return false;
					}
					const std::int32_t want = static_cast<std::int32_t>(floatToBits(parsed.floatValue));
					if (cur == want) {
						return true;
					}
					if (writeOffsetRawLocked(address, want)) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
					return false;
				}
			}
			{
				if (unresolvedCache_.find(key) != unresolvedCache_.end()) {
					return false;
				}
			}
			const std::string candidates[2] = { key, parsed.cleanName };
			const std::size_t nCand = (parsed.cleanName.empty() || parsed.cleanName == key) ? 1 : 2;
			for (std::size_t i = 0; i < nCand; ++i) {
				if (candidates[i].empty()) continue;
				const std::uint64_t gs = findFlagLocked(candidates[i]);
				if (gs == 0) continue;
				std::uint64_t vp = 0;
				if (!resolveValuePointer(gs, vp)) continue;
				if (parsed.type == FlagType::Boolean) {
					std::uint8_t cur = 0;
					if (!readMemory(vp, &cur, sizeof(cur))) continue;
					const std::uint8_t want = parsed.booleanValue ? 1u : 0u;
					if ((cur != 0) == (want != 0)) return true;
					if (writeMemory(vp, &want, sizeof(want))) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
				} else if (parsed.type == FlagType::Integer) {
					std::int32_t cur = 0;
					if (!readMemory(vp, &cur, sizeof(cur))) continue;
					if (cur == parsed.intValue) return true;
					if (writeMemory(vp, &parsed.intValue, sizeof(parsed.intValue))) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
				} else if (parsed.type == FlagType::Float) {
					float cur = 0.0f;
					if (!readMemory(vp, &cur, sizeof(cur))) continue;
					if (std::fabs(cur - parsed.floatValue) < 1e-6f) return true;
					if (writeMemory(vp, &parsed.floatValue, sizeof(parsed.floatValue))) {
						changedOut = true;
						applied_.fetch_add(1, std::memory_order_relaxed);
						return true;
					}
				} else {
					if (writeStringValueLocked(candidates[i], value)) {
						changedOut = true;
						return true;
					}
				}
			}
			if (unresolvedCache_.size() < 65536) {
				unresolvedCache_.insert(key);
			}
			return false;
		}

		bool writeOffsetRaw(std::uint64_t address, std::int32_t value) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return writeOffsetRawLocked(address, value);
		}

		bool offsetLookup(const std::string& key, std::uint64_t& offsetOut) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			offsetOut = 0;
			if (key.empty()) {
				return false;
			}
			const std::string clean = cleanFlagPrefix(key);
			const auto cleanEntry = offsets_.find(clean);
			if (cleanEntry != offsets_.end()) {
				offsetOut = cleanEntry->second;
				return true;
			}
			const auto directEntry = offsets_.find(key);
			if (directEntry != offsets_.end()) {
				offsetOut = directEntry->second;
				return true;
			}
			return false;
		}

		std::uint64_t moduleAddress(std::uint64_t offset) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			if (moduleBase_ == 0) {
				return 0;
			}
			return moduleBase_ + offset;
		}

		int appliedCount() const {
			return applied_.load(std::memory_order_relaxed);
		}

		std::string lastError() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			return lastError_;
		}

		void setLastError(const std::string& message) {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			lastError_ = message;
		}

		bool validateModuleImage() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			if (!isAttachedLocked() || moduleBase_ == 0) {
				return false;
			}
			const std::uint64_t probe = moduleBase_ + kFallbackFakeDataModelPointer;
			const std::uint64_t value = readValue64(probe);
			return value == 0 || isValidUserPointer(value);
		}

		void seedDefaultOffsets() {
			std::lock_guard<std::recursive_mutex> guard(mutex_);
			if (!offsets_.empty()) {
				return;
			}
			for (const auto& entry : defaultOffsetTable()) {
				offsets_[entry.first] = entry.second;
			}
		}

	private:
		MemoryOffsets() = default;

		static constexpr const char* kProcessName = "RobloxPlayerBeta.exe";
		static constexpr std::uint64_t kFallbackFakeDataModelPointer = 0x940d350ull;

		static bool startsWith(const std::string& text, const char* prefix) {
			if (prefix == nullptr) {
				return false;
			}
			const std::size_t length = std::strlen(prefix);
			if (text.size() < length) {
				return false;
			}
			return text.compare(0, length, prefix) == 0;
		}

		static std::int32_t clampToInt32(double value) {
			if (value > static_cast<double>(std::numeric_limits<std::int32_t>::max())) {
				return std::numeric_limits<std::int32_t>::max();
			}
			if (value < static_cast<double>(std::numeric_limits<std::int32_t>::min())) {
				return std::numeric_limits<std::int32_t>::min();
			}
			return static_cast<std::int32_t>(value);
		}

		static bool tryParseInt32(const std::string& text, std::int32_t& out) {
			long long parsed = 0;
			if (!lsjson::parseSigned(text, parsed)) {
				return false;
			}
			if (parsed > static_cast<long long>(std::numeric_limits<std::int32_t>::max()) ||
				parsed < static_cast<long long>(std::numeric_limits<std::int32_t>::min())) {
				return false;
			}
			out = static_cast<std::int32_t>(parsed);
			return true;
		}

		static const std::vector<std::pair<std::string, std::uint64_t>>& flagPrefixTable() {
			static const std::vector<std::pair<std::string, std::uint64_t>> table = {
				{ "SDFString", 9 }, { "DFString", 8 }, { "SFString", 8 }, { "FString", 7 },
				{ "SDFInt", 6 }, { "DFInt", 5 }, { "SFInt", 5 }, { "FInt", 4 },
				{ "DFLog", 5 }, { "FLog", 4 },
				{ "SDFFlag", 7 }, { "DFFlag", 6 }, { "SFFlag", 6 }, { "FFlag", 5 },
				{ "SDFFloat", 8 }, { "DFFloat", 7 }, { "SFFloat", 7 }, { "FFloat", 6 },
				{ "SDFDouble", 9 }, { "DFDouble", 8 }, { "SFDouble", 8 }, { "FDouble", 7 },
				{ "DFVariable", 10 }, { "FVariable", 9 },
				{ "Flag", 4 }, { "Int", 3 }, { "Float", 5 }, { "Double", 6 },
				{ "String", 6 }, { "Log", 3 }, { "Variable", 8 }
			};
			return table;
		}

		static const std::vector<std::vector<std::uint8_t>>& singletonPatterns() {
			static const std::vector<std::vector<std::uint8_t>> patterns = {
				{ 0x48, 0x83, 0xEC, 0x38, 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x4C, 0x8D, 0x05 },
				{ 0x48, 0x83, 0xEC, 0x28, 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0xE8, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x8B, 0x0D },
				{ 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC9, 0x74, 0x2E, 0x48, 0x83, 0xC1 },
				{ 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x0F, 0x84, 0x2E, 0x2E, 0x2E, 0x2E },
				{ 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x74, 0x2E, 0x48, 0x8B, 0x00 },
				{ 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x89, 0x5C, 0x24, 0x20 },
				{ 0x48, 0x8B, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x0F, 0x85, 0x2E, 0x2E, 0x2E, 0x2E },
				{ 0x48, 0x8D, 0x0D, 0x2E, 0x2E, 0x2E, 0x2E, 0xE8, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x8B, 0x0D },
				{ 0x48, 0x8B, 0x05, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x0F, 0x84, 0x2E, 0x2E, 0x2E, 0x2E },
				{ 0x48, 0x8B, 0x05, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x74, 0x2E, 0x48, 0x8B },
				{ 0x48, 0x8B, 0x05, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0, 0x75, 0x2E, 0x48, 0x8B },
				{ 0x48, 0x83, 0xEC, 0x48, 0x48, 0x8B, 0x05, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0 },
				{ 0x48, 0x83, 0xEC, 0x28, 0x48, 0x8B, 0x05, 0x2E, 0x2E, 0x2E, 0x2E, 0x48, 0x85, 0xC0 }
			};
			return patterns;
		}

		static const std::array<std::pair<std::int32_t, std::int32_t>, 5>& patternDisplacements() {
			static const std::array<std::pair<std::int32_t, std::int32_t>, 5> table = {
				std::make_pair(3, 7),
				std::make_pair(7, 11),
				std::make_pair(4, 8),
				std::make_pair(2, 6),
				std::make_pair(10, 14)
			};
			return table;
		}

		static const std::array<std::uint32_t, 7>& flagListOffsets() {
			static const std::array<std::uint32_t, 7> table = {
				0x84b4b28u, 0x805f198u, 0x7723F28u, 0x7C9FB78u, 0x7CA5B78u, 0x7C1E3D8u, 0x843d0a8u
			};
			return table;
		}

		static const std::vector<std::pair<std::string, std::uint64_t>>& defaultOffsetTable() {
			static const std::vector<std::pair<std::string, std::uint64_t>> table = {
				{ "Instance.ChildrenStart", 0x70 }, { "Instance.ChildrenEnd", 0x8 },
				{ "Instance.Name", 0x68 }, { "Instance.Parent", 0x60 },
				{ "Instance.NameContainer", 0x68 }, { "Instance.ClassBase", 0x7560358 },
				{ "FakeDataModel.Pointer", 0x940d350 }, { "FakeDataModel.RealDataModel", 0x1f8 },
				{ "VisualEngine.Pointer", 0x8e87878 }, { "VisualEngine.ViewMatrix", 0x1b0 },
				{ "VisualEngine.Lighting", 0xc68 },
				{ "DataModel.Workspace", 0x168 }, { "DataModel.GameLoaded", 0x670 },
				{ "DataModel.ServerIP", 0x5d0 }, { "DataModel.ServerRegion", 0x318 },
				{ "Workspace.CurrentCamera", 0x4c0 }, { "Player.LocalPlayer", 0x118 },
				{ "Player.Character", 0x2d0 }, { "Stats.FrameTime", 0x1e8 },
				{ "TaskScheduler.Pointer", 0x939d9e8 }, { "TaskScheduler.JobStart", 0xc8 },
				{ "TaskScheduler.JobEnd", 0xd0 }, { "TaskScheduler.JobName", 0x18 },
				{ "TaskScheduler.MaxFPS", 0x328 }
			};
			return table;
		}

		void detachLocked() {
			if (handle_.valid() && pid_ != 0) {
				logMessage(LogLevel::Info, "detached from pid=" + std::to_string(pid_));
			}
			handle_.reset();
			pid_ = 0;
			moduleBase_ = 0;
			moduleSize_ = 0;
			singleton_ = 0;
			mapEnd_ = 0;
			mapList_ = 0;
			mapMask_ = 0;
			hashCache_.clear();
			pointerCache_.clear();
			unresolvedCache_.clear();
		}

		bool isAttachedLocked() {
			if (!handle_.valid() || pid_ == 0) {
				return false;
			}
			if (!processIsAlive(handle_.get())) {
				detachLocked();
				return false;
			}
			return true;
		}

		bool readMemory(std::uint64_t address, void* buffer, std::size_t size) {
			return readProcessMemory(handle_.get(), address, buffer, size);
		}

		bool writeMemory(std::uint64_t address, const void* buffer, std::size_t size, int retries = 3) {
			return writeProcessMemory(handle_.get(), address, buffer, size, retries);
		}

		std::uint64_t readValue64(std::uint64_t address) {
			std::uint64_t value = 0;
			if (!readMemory(address, &value, sizeof(value))) {
				return 0;
			}
			return value;
		}

		std::int32_t readValue32(std::uint64_t address) {
			std::int32_t value = 0;
			if (!readMemory(address, &value, sizeof(value))) {
				return 0;
			}
			return value;
		}

		void cachePointer(const std::string& name, std::uint64_t pointer) {
			if (pointer == 0 || name.empty()) {
				return;
			}
			if (pointerCache_.size() >= kMaxPointerCache) {
				pointerCache_.clear();
			}
			pointerCache_[name] = pointer;
		}

		std::uint64_t cachedPointer(const std::string& name) {
			const auto found = pointerCache_.find(name);
			if (found == pointerCache_.end()) {
				return 0;
			}
			if (!isValidUserPointer(found->second)) {
				pointerCache_.erase(found);
				return 0;
			}
			return found->second;
		}

		std::uint64_t patternScanModule(const std::vector<std::uint8_t>& pattern) {
			if (!handle_.valid() || moduleBase_ == 0 || moduleSize_ == 0) {
				return 0;
			}
			if (pattern.empty() || pattern.size() > 256) {
				return 0;
			}

			const std::size_t patternLength = pattern.size();
			const std::uint64_t scanSize = moduleSize_ < kPatternScanLimit ? moduleSize_ : kPatternScanLimit;
			if (scanSize < patternLength) {
				return 0;
			}

			std::vector<std::uint8_t> buffer(kPatternReadChunk, 0);
			std::uint64_t offset = 0;

			while (offset < scanSize) {
				const std::uint64_t remaining = scanSize - offset;
				const std::size_t toRead = remaining < kPatternReadChunk ? static_cast<std::size_t>(remaining) : kPatternReadChunk;
				if (toRead < patternLength) {
					break;
				}

				if (readMemory(moduleBase_ + offset, buffer.data(), toRead)) {
					const std::size_t limit = toRead - patternLength;
					for (std::size_t index = 0; index <= limit; ++index) {
						bool matched = true;
						for (std::size_t probe = 0; probe < patternLength; ++probe) {
							if (pattern[probe] != 0x2E && pattern[probe] != buffer[index + probe]) {
								matched = false;
								break;
							}
						}
						if (matched) {
							return moduleBase_ + offset + index;
						}
					}
				}

				offset += static_cast<std::uint64_t>(toRead - patternLength + 1);
			}
			return 0;
		}

		std::uint64_t singletonFromPatternLocked() {
			if (!handle_.valid() || moduleBase_ == 0) {
				return 0;
			}

			for (const auto& pattern : singletonPatterns()) {
				const std::uint64_t matchAddress = patternScanModule(pattern);
				if (matchAddress == 0) {
					continue;
				}

				for (const auto& displacement : patternDisplacements()) {
					const std::uint64_t displacementAddress = matchAddress + static_cast<std::uint64_t>(displacement.first);
					std::int32_t relativeOffset = 0;
					if (!readMemory(displacementAddress, &relativeOffset, sizeof(relativeOffset))) {
						continue;
					}

					const std::int64_t pointerAddress =
						static_cast<std::int64_t>(matchAddress) +
						static_cast<std::int64_t>(displacement.second) +
						static_cast<std::int64_t>(relativeOffset);
					if (pointerAddress < static_cast<std::int64_t>(kMinValidPointer)) {
						continue;
					}

					const std::uint64_t value = readValue64(static_cast<std::uint64_t>(pointerAddress));
					if (isValidUserPointer(value)) {
						singleton_ = value + 8;
						logMessage(LogLevel::Info, "singleton resolved by pattern at " + lsjson::hexPointer(singleton_));
						return singleton_;
					}
				}
			}
			return 0;
		}

		std::uint64_t singletonFromOffsetsLocked() {
			if (!handle_.valid() || moduleBase_ == 0) {
				return 0;
			}

			const auto dynPtr = offsets_.find("FFlagList.Pointer");
			if (dynPtr != offsets_.end() && dynPtr->second != 0) {
				const std::uint64_t value = readValue64(moduleBase_ + dynPtr->second);
				if (isValidUserPointer(value)) {
					const std::uint64_t mapBase = value + 8;
					std::uint64_t probe = 0;
					if (readMemory(mapBase, &probe, sizeof(probe))) {
						singleton_ = mapBase;
						logMessage(LogLevel::Info, "singleton resolved by FFlagList.Pointer at " + lsjson::hexPointer(singleton_));
						return mapBase;
					}
				}
			}

			for (const std::uint32_t offset : flagListOffsets()) {
				const std::uint64_t value = readValue64(moduleBase_ + static_cast<std::uint64_t>(offset));
				if (!isValidUserPointer(value)) {
					continue;
				}

				const std::uint64_t mapBase = value + 8;
				std::uint64_t probe = 0;
				if (!readMemory(mapBase, &probe, sizeof(probe))) {
					continue;
				}

				singleton_ = mapBase;
				logMessage(LogLevel::Info, "singleton resolved by offset table at " + lsjson::hexPointer(singleton_));
				return mapBase;
			}
			return 0;
		}

		std::uint64_t findSingletonLocked() {
			if (!handle_.valid() || moduleBase_ == 0) {
				return 0;
			}

			const std::uint64_t fromPattern = singletonFromPatternLocked();
			if (fromPattern != 0) {
				return fromPattern;
			}
			return singletonFromOffsetsLocked();
		}

		bool getMapHeaderLocked() {
			if (singleton_ != 0 && mapMask_ != 0 && mapList_ != 0) {
				return true;
			}

			if (singleton_ == 0) {
				findSingletonLocked();
			}
			if (singleton_ == 0) {
				return false;
			}

			std::uint8_t raw[56]{};
			if (!readMemory(singleton_, raw, sizeof(raw))) {
				return false;
			}

			std::uint64_t end = 0;
			std::uint64_t list = 0;
			std::uint64_t mask = 0;
			std::memcpy(&end, raw + kMapEndOffset, sizeof(end));
			std::memcpy(&list, raw + kMapListOffset, sizeof(list));
			std::memcpy(&mask, raw + kMapMaskOffset, sizeof(mask));

			if (!isValidUserPointer(list) || mask == 0) {
				const std::int32_t alternativeOffsets[3][3] = {
					{ 0x00, 0x10, 0x28 },
					{ 0x08, 0x18, 0x30 },
					{ 0x00, 0x18, 0x38 }
				};

				bool found = false;
				for (const auto& candidate : alternativeOffsets) {
					std::uint64_t candidateEnd = 0;
					std::uint64_t candidateList = 0;
					std::uint64_t candidateMask = 0;
					std::memcpy(&candidateEnd, raw + candidate[0], sizeof(candidateEnd));
					std::memcpy(&candidateList, raw + candidate[1], sizeof(candidateList));
					std::memcpy(&candidateMask, raw + candidate[2], sizeof(candidateMask));

					if (candidateMask != 0 && isValidUserPointer(candidateList)) {
						end = candidateEnd;
						list = candidateList;
						mask = candidateMask;
						found = true;
						break;
					}
				}
				if (!found) {
					return false;
				}
			}

			mapEnd_ = end;
			mapList_ = list;
			mapMask_ = mask;
			return true;
		}

		bool readNodeName(const std::uint8_t* entryData, std::string& nameOut) {
			nameOut.clear();
			std::int32_t size = 0;
			std::memcpy(&size, entryData + kEntryStringOffset + kStringSizeOffset, sizeof(size));
			if (size <= 0 || size > static_cast<std::int32_t>(kMaxFlagName)) {
				return false;
			}

			std::int32_t allocation = 0;
			std::memcpy(&allocation, entryData + kEntryStringOffset + kStringAllocationOffset, sizeof(allocation));
			if (allocation > 15) {
				std::uint64_t pointer = 0;
				std::memcpy(&pointer, entryData + kEntryStringOffset, sizeof(pointer));
				if (!isValidUserPointer(pointer)) {
					return false;
				}
				std::vector<char> buffer(static_cast<std::size_t>(size) + 1, '\0');
				if (!readMemory(pointer, buffer.data(), static_cast<std::size_t>(size))) {
					return false;
				}
				buffer[static_cast<std::size_t>(size)] = '\0';
				nameOut.assign(buffer.data(), static_cast<std::size_t>(size));
				return true;
			}

			nameOut.assign(reinterpret_cast<const char*>(entryData + kEntryStringOffset), static_cast<std::size_t>(size));
			return true;
		}

		std::uint64_t scanBucketLocked(std::uint64_t bucketIndex, const std::string& name) {
			if (bucketIndex > 0xFFFFFFFFull) {
				return 0;
			}

			const std::uint64_t bucketAddress = mapList_ + bucketIndex * 16ull;
			std::uint8_t bucketData[16]{};
			if (!readMemory(bucketAddress, bucketData, sizeof(bucketData))) {
				return 0;
			}

			std::uint64_t node = 0;
			std::memcpy(&node, bucketData + 8, sizeof(node));
			if (!isValidUserPointer(node) || node == mapEnd_) {
				return 0;
			}

			std::vector<std::uint64_t> visited;
			visited.reserve(kMaxBucketChain);

			for (std::size_t iteration = 0; iteration < kMaxBucketChain; ++iteration) {
				bool alreadySeen = false;
				for (const std::uint64_t seen : visited) {
					if (seen == node) {
						alreadySeen = true;
						break;
					}
				}
				if (alreadySeen) {
					break;
				}
				visited.push_back(node);

				std::uint8_t entryData[kEntryReadSize]{};
				if (!readMemory(node, entryData, sizeof(entryData))) {
					break;
				}

				std::uint64_t forward = 0;
				std::memcpy(&forward, entryData + kEntryNextOffset, sizeof(forward));

				std::string entryName;
				if (readNodeName(entryData, entryName) && entryName == name) {
					std::uint64_t getterSetter = 0;
					std::memcpy(&getterSetter, entryData + kEntryGetterSetterOffset, sizeof(getterSetter));
					if (isValidUserPointer(getterSetter)) {
						cachePointer(name, getterSetter);
						return getterSetter;
					}
				}

				if (!isValidUserPointer(forward) || forward == node) {
					break;
				}
				node = forward;
			}
			return 0;
		}

		std::uint64_t findFlagLocked(const std::string& name) {
			const std::uint64_t cached = cachedPointer(name);
			if (cached != 0) {
				return cached;
			}
			if (!getMapHeaderLocked()) {
				return 0;
			}

			const std::uint64_t primaryHash = fnv1a64(name) & mapMask_;
			std::uint64_t found = scanBucketLocked(primaryHash, name);
			if (found != 0) {
				return found;
			}

			const std::uint64_t alternativeHash = static_cast<std::uint64_t>(fnv1a32(name)) & mapMask_;
			if (alternativeHash != primaryHash) {
				found = scanBucketLocked(alternativeHash, name);
			}
			return found;
		}

		bool resolveValuePointer(std::uint64_t getterSetter, std::uint64_t& valuePointerOut) {
			valuePointerOut = 0;
			std::vector<std::uint8_t> fieldData(static_cast<std::size_t>(kNodeReadSize), 0);
			if (!readMemory(getterSetter, fieldData.data(), fieldData.size())) {
				return false;
			}
			std::uint64_t valuePointer = 0;
			std::memcpy(&valuePointer, fieldData.data() + kValuePointerOffset, sizeof(valuePointer));
			if (!isValidUserPointer(valuePointer)) {
				return false;
			}
			valuePointerOut = valuePointer;
			return true;
		}

		bool writeIntValueLocked(const std::string& name, std::int32_t value) {
			const std::uint64_t getterSetter = findFlagLocked(name);
			if (getterSetter == 0) {
				return false;
			}
			std::uint64_t valuePointer = 0;
			if (!resolveValuePointer(getterSetter, valuePointer)) {
				return false;
			}
			return writeMemory(valuePointer, &value, sizeof(value));
		}

		bool writeFloatValueLocked(const std::string& name, float value) {
			const std::uint64_t getterSetter = findFlagLocked(name);
			if (getterSetter == 0) {
				return false;
			}
			std::uint64_t valuePointer = 0;
			if (!resolveValuePointer(getterSetter, valuePointer)) {
				return false;
			}
			return writeMemory(valuePointer, &value, sizeof(value));
		}

		bool writeBoolValueLocked(const std::string& name, bool value) {
			const std::uint64_t getterSetter = findFlagLocked(name);
			if (getterSetter == 0) {
				return false;
			}
			std::uint64_t valuePointer = 0;
			if (!resolveValuePointer(getterSetter, valuePointer)) {
				return false;
			}
			const std::uint8_t raw = value ? 1u : 0u;
			return writeMemory(valuePointer, &raw, sizeof(raw));
		}

		bool writeStringValueLocked(const std::string& name, const std::string& value) {
			const std::uint64_t getterSetter = findFlagLocked(name);
			if (getterSetter == 0) {
				return false;
			}

			std::uint64_t valuePointer = 0;
			if (!resolveValuePointer(getterSetter, valuePointer)) {
				return false;
			}

			std::vector<std::uint8_t> fieldData(static_cast<std::size_t>(kNodeReadSize), 0);
			if (!readMemory(getterSetter, fieldData.data(), fieldData.size())) {
				return false;
			}

			std::int32_t capacity = 0;
			std::memcpy(&capacity, fieldData.data() + kValuePointerOffset + kStringSizeOffset, sizeof(capacity));

			const std::size_t length = value.size();
			if (length > 0x10000) {
				return false;
			}

			if (length <= 15) {
				std::uint8_t inlineObject[32]{};
				if (length > 0) {
					std::memcpy(inlineObject, value.data(), length);
				}
				const std::int32_t inlineLength = static_cast<std::int32_t>(length);
				const std::int32_t inlineCapacity = 15;
				std::memcpy(inlineObject + 16, &inlineLength, sizeof(inlineLength));
				std::memcpy(inlineObject + 24, &inlineCapacity, sizeof(inlineCapacity));
				return writeMemory(valuePointer, inlineObject, sizeof(inlineObject));
			}

			if (capacity < static_cast<std::int32_t>(length)) {
				return false;
			}

			const std::uint64_t bufferPointer = readValue64(valuePointer);
			if (!isValidUserPointer(bufferPointer)) {
				return false;
			}

			std::vector<char> payload(length + 1, '\0');
			std::memcpy(payload.data(), value.data(), length);
			if (!writeMemory(bufferPointer, payload.data(), payload.size())) {
				return false;
			}
			const std::int64_t writtenLength = static_cast<std::int64_t>(length);
			return writeMemory(valuePointer + 8, &writtenLength, sizeof(writtenLength));
		}

		bool writeHashmapLocked(const std::string& key, const std::string& cleanName, const ParsedFlag& parsed, const std::string& rawValue) {
			const std::string candidates[2] = { key, cleanName };
			const std::size_t candidateCount = (cleanName.empty() || cleanName == key) ? 1 : 2;

			for (std::size_t index = 0; index < candidateCount; ++index) {
				const std::string& candidate = candidates[index];
				if (candidate.empty()) {
					continue;
				}
				switch (parsed.type) {
				case FlagType::Boolean:
					if (writeBoolValueLocked(candidate, parsed.booleanValue)) {
						return true;
					}
					break;
				case FlagType::Integer:
					if (writeIntValueLocked(candidate, parsed.intValue)) {
						return true;
					}
					break;
				case FlagType::Float:
					if (writeFloatValueLocked(candidate, parsed.floatValue)) {
						return true;
					}
					break;
				default:
					if (writeStringValueLocked(candidate, rawValue)) {
						return true;
					}
					break;
				}
			}
			return false;
		}

		bool writeViaOffsetLocked(const std::string& key, const std::string& cleanName, const ParsedFlag& parsed) {
			if (moduleBase_ == 0 || offsets_.empty()) {
				return false;
			}

			std::uint64_t offsetValue = 0;
			bool haveOffset = false;
			const auto direct = offsets_.find(key);
			if (direct != offsets_.end()) {
				offsetValue = direct->second;
				haveOffset = true;
			}
			else if (!cleanName.empty()) {
				const auto cleaned = offsets_.find(cleanName);
				if (cleaned != offsets_.end()) {
					offsetValue = cleaned->second;
					haveOffset = true;
				}
			}
			if (!haveOffset) {
				return false;
			}

			const std::uint64_t address = moduleBase_ + offsetValue;

			switch (parsed.type) {
			case FlagType::Boolean:
				return writeOffsetBoolLocked(address, parsed.booleanValue);
			case FlagType::Integer:
				return writeOffsetRawLocked(address, parsed.intValue);
			case FlagType::Float: {
				const std::uint32_t bits = floatToBits(parsed.floatValue);
				const std::int32_t raw = static_cast<std::int32_t>(bits);
				return writeOffsetRawLocked(address, raw);
			}
			default:
				return false;
			}
		}

		bool writeOffsetBoolLocked(std::uint64_t address, bool value) {
			if (!isValidUserPointer(address)) {
				return false;
			}
			const std::uint8_t raw = value ? 1u : 0u;
			return writeMemory(address, &raw, sizeof(raw));
		}

		bool writeOffsetRawLocked(std::uint64_t address, std::int32_t value) {
			if (!isValidUserPointer(address)) {
				return false;
			}
			return writeMemory(address, &value, sizeof(value));
		}

		std::recursive_mutex mutex_;
		ProcessHandle handle_;
		DWORD pid_ = 0;
		std::uint64_t moduleBase_ = 0;
		std::uint64_t moduleSize_ = 0;
		std::uint64_t singleton_ = 0;
		std::uint64_t mapEnd_ = 0;
		std::uint64_t mapList_ = 0;
		std::uint64_t mapMask_ = 0;
		std::unordered_map<std::string, std::uint64_t> offsets_;
		std::unordered_map<std::string, std::uint64_t> hashCache_;
		std::unordered_map<std::string, std::uint64_t> pointerCache_;
		std::unordered_set<std::string> unresolvedCache_;
		std::string lastError_;
		std::atomic<int> applied_{ 0 };
	};

}
