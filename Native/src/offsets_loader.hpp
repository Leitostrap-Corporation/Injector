#pragma once
// Per-version offset loading for the memory method.
//
// Order of preference:
//   1. %LocalAppData%\Leitostrap\offsets\<version>\ -> per-version cache
//   2. %LocalAppData%\Leitostrap\  -> FFlags.json / Offsets.json / *.hpp
//   3. remote dump for the running Roblox version: the archive entry for that
//      exact version first; the "latest" dump is only accepted when the running
//      build IS the latest, so an older client never gets foreign offsets
//   4. static fallbacks from off.hpp
//
// Everything that lands here is merged into MemoryOffsets, which is the same
// store the flag writer and the watchdog read from.

#include "driver.hpp"
#include "json.hpp"
#include "memory_offsets.hpp"
#include "off.hpp"

#include <nlohmann/json.hpp>

#include "fflags/offsets.h"
#include "fflags/roblox.h"
#include "fflags/utils.h"

#include <atomic>
#include <cstdint>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <utility>
#include <vector>

namespace leito {
namespace dump {

	using Pairs = std::vector<std::pair<std::string, std::uint64_t>>;

	inline std::string installRoot() {
		const char* local = std::getenv("LOCALAPPDATA");
		std::filesystem::path base = local ? std::filesystem::path(local) : std::filesystem::temp_directory_path();
		return (base / "Leitostrap").string();
	}

	inline bool readWholeFile(const std::filesystem::path& path, std::string& out) {
		std::error_code ec;
		if (!std::filesystem::is_regular_file(path, ec)) {
			return false;
		}
		const std::uintmax_t size = std::filesystem::file_size(path, ec);
		if (ec || size == 0 || size > (128ull * 1024ull * 1024ull)) {
			return false;
		}
		std::ifstream stream(path, std::ios::binary);
		if (!stream.is_open()) {
			return false;
		}
		out.assign(static_cast<std::size_t>(size), '\0');
		stream.read(out.data(), static_cast<std::streamsize>(size));
		if (stream.gcount() <= 0) {
			return false;
		}
		out.resize(static_cast<std::size_t>(stream.gcount()));
		return true;
	}

	// Accepts flat objects, {"offsets"/"Offsets": {...}} (nested, flattened
	// with dotted paths), {"FFlags": {...}} and the Leito dump shape
	// {"FFlagOffsets":{"FFlagList":{...},"FFlags":{...}}}. Values may be
	// decimal or "0x"-prefixed strings.
	inline bool jsonValue(const nlohmann::json& value, std::uint64_t& out) {
		if (value.is_number_unsigned() || value.is_number_integer()) {
			out = static_cast<std::uint64_t>(value.get<std::uint64_t>());
			return true;
		}
		if (value.is_string()) {
			unsigned long long parsed = 0;
			if (!lsjson::parseUnsigned(value.get<std::string>(), parsed)) {
				return false;
			}
			out = static_cast<std::uint64_t>(parsed);
			return true;
		}
		return false;
	}

	inline void flattenObject(const nlohmann::json& object, const std::string& prefix,
		Pairs& out, int depth) {
		if (depth > 6 || out.size() > 400000) {
			return;
		}
		for (auto it = object.begin(); it != object.end(); ++it) {
			if (it.key().empty() || it.key().size() > 256) {
				continue;
			}
			const std::string key = prefix.empty() ? it.key() : prefix + "." + it.key();
			if (it.value().is_object()) {
				flattenObject(it.value(), key, out, depth + 1);
				continue;
			}
			std::uint64_t value = 0;
			if (jsonValue(it.value(), value)) {
				out.emplace_back(key, value);
			}
		}
	}

	inline bool parseOffsetsJson(const std::string& text, Pairs& out) {
		try {
			const nlohmann::json root = nlohmann::json::parse(text, nullptr, false);
			if (!root.is_object()) {
				return false;
			}
			const std::size_t before = out.size();

			// Leito shape: flag RVAs live one level under FFlagOffsets, and the
			// flag-map header rides along as FFlagList with its own key names.
			const auto ffo = root.find("FFlagOffsets");
			if (ffo != root.end() && ffo->is_object()) {
				const auto list = ffo->find("FFlagList");
				if (list != ffo->end() && list->is_object()) {
					flattenObject(*list, "FFlagList", out, 0);
				}
				const auto flags = ffo->find("FFlags");
				if (flags != ffo->end() && flags->is_object()) {
					flattenObject(*flags, "", out, 0);
				}
			}

			static const char* kContainers[] = { "FFlags", "offsets", "Offsets", "flags" };
			for (const char* name : kContainers) {
				const auto it = root.find(name);
				if (it == root.end() || !it->is_object()) {
					continue;
				}
				flattenObject(*it, "", out, 0);
				break;
			}

			if (out.size() == before) {
				// Flat object: every direct child is an offset.
				flattenObject(root, "", out, 0);
			}
			return out.size() > before;
		}
		catch (...) {
			return false;
		}
	}

	// Flattens a dumped hpp with namespace qualification so keys land the way
	// the rest of the engine looks them up ("Lighting.FogEnd",
	// "MeshPart.MeshId", ...). Entries inside a FFlags block also get a bare
	// alias because flag lookup strips the FFlag/DFInt style prefix and hits
	// the map with the bare name.
	inline bool parseOffsetsHpp(const std::string& text, Pairs& out) {
		const std::size_t before = out.size();

		std::vector<std::string> stack;
		std::size_t position = 0;
		const std::size_t length = text.size();
		constexpr std::size_t kMaxKey = 512;

		auto pushLine = [&](const char* begin, const char* end) {
			const std::string line(begin, end);

			std::size_t first = line.find_first_not_of(" \t\r\n");
			if (first == std::string::npos) {
				return;
			}
			if (line.compare(first, 9, "namespace") == 0) {
				const std::size_t nameStart = line.find_first_not_of(" \t", first + 9);
				if (nameStart == std::string::npos) {
					return;
				}
				std::size_t nameEnd = nameStart;
				while (nameEnd < line.size() &&
					((line[nameEnd] >= 'a' && line[nameEnd] <= 'z') ||
						(line[nameEnd] >= 'A' && line[nameEnd] <= 'Z') ||
						(line[nameEnd] >= '0' && line[nameEnd] <= '9') ||
						line[nameEnd] == '_')) {
					++nameEnd;
				}
				if (nameEnd > nameStart) {
					stack.push_back(line.substr(nameStart, nameEnd - nameStart));
				}
				return;
			}
			if (line[first] == '}') {
				if (!stack.empty()) {
					stack.pop_back();
				}
				return;
			}

			// inline constexpr uintptr_t Name = 0xHEX;
			static const char* kNeedle = "uintptr_t ";
			const std::size_t typePos = line.find(kNeedle);
			if (typePos == std::string::npos) {
				return;
			}
			const std::size_t nameStart = typePos + 10;
			std::size_t nameEnd = nameStart;
			while (nameEnd < line.size() &&
				((line[nameEnd] >= 'a' && line[nameEnd] <= 'z') ||
					(line[nameEnd] >= 'A' && line[nameEnd] <= 'Z') ||
					(line[nameEnd] >= '0' && line[nameEnd] <= '9') ||
					line[nameEnd] == '_')) {
				++nameEnd;
			}
			if (nameEnd == nameStart) {
				return;
			}
			const std::size_t hexPos = line.find("0x", nameEnd);
			if (hexPos == std::string::npos || hexPos + 2 >= line.size()) {
				return;
			}
			std::size_t hexEnd = hexPos + 2;
			while (hexEnd < line.size() &&
				((line[hexEnd] >= '0' && line[hexEnd] <= '9') ||
					(line[hexEnd] >= 'a' && line[hexEnd] <= 'f') ||
					(line[hexEnd] >= 'A' && line[hexEnd] <= 'F'))) {
				++hexEnd;
			}
			if (hexEnd == hexPos + 2) {
				return;
			}

			std::uint64_t value = 0;
			try {
				value = std::stoull(line.substr(hexPos + 2, hexEnd - hexPos - 2), nullptr, 16);
			}
			catch (...) {
				return;
			}

			const std::string leaf = line.substr(nameStart, nameEnd - nameStart);
			if (leaf.empty() || leaf.size() > kMaxKey) {
				return;
			}

			std::string qualified;
			bool firstSegment = true;
			bool flagBlock = false;
			for (const std::string& segment : stack) {
				if (segment == "Offsets") {
					continue;
				}
				if (!firstSegment) {
					qualified += ".";
				}
				qualified += segment;
				firstSegment = false;
				if (segment == "FFlags") {
					flagBlock = true;
				}
			}
			if (!firstSegment) {
				qualified += ".";
			}
			qualified += leaf;
			if (qualified.size() > kMaxKey) {
				return;
			}

			out.emplace_back(qualified, value);
			if (flagBlock && !firstSegment) {
				// Bare alias: flag lookup uses the prefix-stripped name.
				out.emplace_back(leaf, value);
			}
		};

		while (position < length) {
			std::size_t end = text.find('\n', position);
			if (end == std::string::npos) {
				end = length;
			}
			pushLine(text.data() + position, text.data() + end);
			position = end + 1;
		}

		return out.size() > before;
	}

	inline int applyPairs(const Pairs& pairs) {
		if (pairs.empty()) {
			return 0;
		}
		MemoryOffsets::instance().mergeOffsets(pairs);
		return static_cast<int>(pairs.size());
	}

	// Pulls every offset-bearing file we can find in the install root.
	inline int loadLocal(Pairs& collected) {
		const std::filesystem::path root(installRoot());
		static const char* kJsonNames[] = { "FFlags.json", "Offsets.json", "offsets.json", "FFlagsHex.json" };
		static const char* kHppNames[] = { "FFlags.hpp", "Offsets.hpp", "offsets.hpp" };

		int found = 0;
		std::string text;
		for (const char* name : kJsonNames) {
			if (!readWholeFile(root / name, text)) {
				continue;
			}
			Pairs parsed;
			if (parseOffsetsJson(text, parsed)) {
				collected.insert(collected.end(), parsed.begin(), parsed.end());
				++found;
				logMessage(LogLevel::Info, std::string("offsets: loaded ") + name + " (" + std::to_string(parsed.size()) + ")");
			}
		}
		for (const char* name : kHppNames) {
			if (!readWholeFile(root / name, text)) {
				continue;
			}
			Pairs parsed;
			if (parseOffsetsHpp(text, parsed)) {
				collected.insert(collected.end(), parsed.begin(), parsed.end());
				++found;
				logMessage(LogLevel::Info, std::string("offsets: loaded ") + name + " (" + std::to_string(parsed.size()) + ")");
			}
		}
		return found;
	}

	inline bool fetchText(const std::string& url, std::string& out, int timeoutMs = 8000) {
		out = fflags::http_get(url, timeoutMs);
		// A body that starts like HTML is a soft-404 page, not a dump.
		if (out.size() < 32) {
			return false;
		}
		const std::size_t first = out.find_first_not_of(" \t\r\n");
		if (first == std::string::npos) {
			return false;
		}
		if (out[first] == '<') {
			return false;
		}
		return true;
	}

	inline std::string runningProcessVersion(DWORD pid = 0) {
		DWORD targetPid = pid != 0 ? pid : fflags::find_roblox_pid().value_or(0);
		if (targetPid != 0) {
			HANDLE h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, targetPid);
			if (h != nullptr) {
				wchar_t exePath[MAX_PATH * 2]{};
				DWORD len = static_cast<DWORD>(sizeof(exePath) / sizeof(wchar_t));
				if (QueryFullProcessImageNameW(h, 0, exePath, &len) && len > 0) {
					CloseHandle(h);
					std::string utf8 = std::filesystem::path(exePath).parent_path().filename().string();
					if (const auto hash = fflags::extract_version_hash(utf8)) {
						return *hash;
					}
				}
				else {
					CloseHandle(h);
				}
			}
		}
		if (const auto regVer = fflags::get_roblox_version_string()) {
			return *regVer;
		}
		return std::string();
	}

	inline std::string extractClientVersion(const std::string& text) {
		const std::size_t pos = text.find("ClientVersion");
		if (pos == std::string::npos) return std::string();
		const std::size_t q1 = text.find('"', pos);
		if (q1 == std::string::npos) return std::string();
		const std::size_t q2 = text.find('"', q1 + 1);
		if (q2 == std::string::npos || q2 <= q1 + 1) return std::string();
		const auto hash = fflags::extract_version_hash(text.substr(q1 + 1, q2 - q1 - 1));
		return hash ? *hash : std::string();
	}

	inline void saveVersionCache(const std::string& version, const std::string& fileName, const std::string& content) {
		if (version.empty() || content.size() < 32) return;
		std::error_code ec;
		const std::filesystem::path dir = std::filesystem::path(installRoot()) / "offsets" / version;
		std::filesystem::create_directories(dir, ec);
		std::ofstream out(dir / fileName, std::ios::binary | std::ios::trunc);
		if (out.is_open()) {
			out.write(content.data(), static_cast<std::streamsize>(content.size()));
		}
	}

	inline int loadVersionCache(const std::string& version, Pairs& collected) {
		if (version.empty()) return 0;
		const std::filesystem::path dir = std::filesystem::path(installRoot()) / "offsets" / version;
		static const char* kFiles[] = { "FFlags.hpp", "FFlags.json", "Offsets.hpp", "Offsets.json" };
		int loaded = 0;
		std::string text;
		for (const char* name : kFiles) {
			if (!readWholeFile(dir / name, text)) continue;
			Pairs parsed;
			const bool isJson = std::string(name).find(".json") != std::string::npos;
			const bool ok = isJson ? parseOffsetsJson(text, parsed) : parseOffsetsHpp(text, parsed);
			if (ok) {
				collected.insert(collected.end(), parsed.begin(), parsed.end());
				++loaded;
			}
		}
		if (loaded > 0) {
			logMessage(LogLevel::Info, "offsets: loaded cached " + version + " (" + std::to_string(loaded) + " files)");
		}
		return loaded;
	}

	inline int fetchRemote(const std::string& version, Pairs& collected) {
		static const char* kLatestBase = "https://offsets-leitos.netlify.app/Latest%20Offsets-FFlags%20(Overview)";
		static const char* kArchiveBase = "https://offsets-leitos.netlify.app/Version%20Offsets-FFlags%20(Archive)";
		static const char* kSupabaseRaw = "https://YOUR_PROJECT.supabase.co/storage/v1/object/public/raw";

		int totalFetched = 0;
		bool matchedRunningVersion = false;
		std::string text;

		std::vector<std::pair<std::string, std::string>> candidateFflags;
		if (!version.empty()) {
			candidateFflags.emplace_back(std::string(kArchiveBase) + "/" + version + "/FFlags.hpp", "FFlags.hpp");
			candidateFflags.emplace_back(std::string(kArchiveBase) + "/" + version + "/FFlags.json", "FFlags.json");
		}

		bool loadedArchiveFlags = false;
		if (!version.empty()) {
			for (const auto& cand : candidateFflags) {
				if (!fetchText(cand.first, text)) continue;
				Pairs parsed;
				const bool ok = cand.second == "FFlags.json" ? parseOffsetsJson(text, parsed) : parseOffsetsHpp(text, parsed);
				if (ok) {
					collected.insert(collected.end(), parsed.begin(), parsed.end());
					totalFetched += static_cast<int>(parsed.size());
					saveVersionCache(version, cand.second, text);
					matchedRunningVersion = true;
					loadedArchiveFlags = true;
					logMessage(LogLevel::Info, "offsets: fetched archive FFlags for " + version + " (" + std::to_string(parsed.size()) + ")");
					break;
				}
			}
			std::vector<std::pair<std::string, std::string>> candidateStruct = {
				{ std::string(kArchiveBase) + "/" + version + "/Offsets.hpp", "Offsets.hpp" },
				{ std::string(kArchiveBase) + "/" + version + "/Offsets.json", "Offsets.json" }
			};
			for (const auto& cand : candidateStruct) {
				if (!fetchText(cand.first, text)) continue;
				Pairs parsed;
				const bool ok = cand.second == "Offsets.json" ? parseOffsetsJson(text, parsed) : parseOffsetsHpp(text, parsed);
				if (ok) {
					collected.insert(collected.end(), parsed.begin(), parsed.end());
					totalFetched += static_cast<int>(parsed.size());
					saveVersionCache(version, cand.second, text);
					logMessage(LogLevel::Info, "offsets: fetched archive Offsets for " + version + " (" + std::to_string(parsed.size()) + ")");
					break;
				}
			}
		}

		std::string latestVersion;
		if (!loadedArchiveFlags) {
			for (const auto& url : std::vector<std::string>{
				std::string(kLatestBase) + "/FFlags.hpp",
				std::string(kLatestBase) + "/FFlags.json" }) {
				if (!fetchText(url, text)) continue;
				latestVersion = extractClientVersion(text);
				Pairs parsed;
				const bool isJson = url.compare(url.size() - 5, 5, ".json") == 0;
				const bool ok = isJson ? parseOffsetsJson(text, parsed) : parseOffsetsHpp(text, parsed);
				if (ok) {
					// The "latest" dump may only back the running build when it
					// really is that build. A user on an older Roblox gets the
					// archive dump for their own version, never this one.
					const bool usable = version.empty() ||
						(!latestVersion.empty() && latestVersion == version);
					if (usable) {
						collected.insert(collected.end(), parsed.begin(), parsed.end());
						totalFetched += static_cast<int>(parsed.size());
						matchedRunningVersion = true;
						if (!latestVersion.empty()) {
							saveVersionCache(latestVersion, isJson ? "FFlags.json" : "FFlags.hpp", text);
						}
						logMessage(LogLevel::Info, "offsets: fetched latest FFlags (" + std::to_string(parsed.size()) + ", ver=" + latestVersion + ")");
					}
					else {
						logMessage(LogLevel::Warning,
							"offsets: latest dump is " + (latestVersion.empty() ? std::string("unknown") : latestVersion) +
							" but Roblox runs " + version + " -> archive offsets kept, latest discarded");
					}
					break;
				}
			}
		}

		const std::string engineUrl = std::string(kSupabaseRaw) + "/offsets.hpp";
		if (fetchText(engineUrl, text, 10000)) {
			const std::string supVer = extractClientVersion(text);
			// Same rule: an engine dump only applies to the build it was taken
			// from (or when the running build could not be determined).
			if (version.empty() || (!supVer.empty() && supVer == version)) {
				Pairs engineParsed;
				if (parseOffsetsHpp(text, engineParsed)) {
					collected.insert(collected.end(), engineParsed.begin(), engineParsed.end());
					totalFetched += static_cast<int>(engineParsed.size());
					matchedRunningVersion = true;
					logMessage(LogLevel::Info, "offsets: fetched engine offsets.hpp (" + std::to_string(engineParsed.size()) + ", ver=" + supVer + ")");
				}
			}
			else {
				logMessage(LogLevel::Warning,
					"offsets: engine dump is " + supVer + " but Roblox runs " + version + " -> skipped");
			}
		}

		if (totalFetched == 0) {
			logMessage(LogLevel::Warning,
				"offsets: no remote dump reachable for " + (version.empty() ? std::string("unknown build") : version));
		}
		else if (!matchedRunningVersion && !version.empty()) {
			logMessage(LogLevel::Warning,
				"offsets: no source matched running build " + version + ", static fallbacks stay in effect");
		}
		return totalFetched;
	}

	inline int seedFallbacks() {
		Pairs pairs;
		pairs.reserve(96);
		pairs.emplace_back("FakeDataModel.Pointer", off::FakeDataModel::Pointer);
		pairs.emplace_back("FakeDataModel.RealDataModel", off::FakeDataModel::RealDataModel);
		pairs.emplace_back("VisualEngine.Pointer", off::VisualEngine::Pointer);
		pairs.emplace_back("VisualEngine.ViewMatrix", off::VisualEngine::ViewMatrix);
		pairs.emplace_back("VisualEngine.Dimensions", off::VisualEngine::Dimensions);
		pairs.emplace_back("VisualEngine.FakeDataModel", off::VisualEngine::FakeDataModel);
		pairs.emplace_back("VisualEngine.RenderView", off::VisualEngine::RenderView);
		pairs.emplace_back("VisualEngine.Lighting", off::VisualEngine::Lighting);
		pairs.emplace_back("RenderView.VisualEngine", off::RenderView::VisualEngine);
		pairs.emplace_back("RenderView.DeviceD3D11", off::RenderView::DeviceD3D11);
		pairs.emplace_back("DeviceD3D11Gfx.SwapChainPtr", off::DeviceD3D11Gfx::SwapChainPtr);
		pairs.emplace_back("DeviceD3D11Gfx.DevicePtr", off::DeviceD3D11Gfx::DevicePtr);
		pairs.emplace_back("DeviceD3D11Gfx.ContextPtr", off::DeviceD3D11Gfx::ContextPtr);
		pairs.emplace_back("Instance.ChildrenStart", off::Instance::ChildrenStart);
		pairs.emplace_back("Instance.ChildrenEnd", off::Instance::ChildrenEnd);
		pairs.emplace_back("Instance.ChildrenStride", off::Instance::ChildrenStride);
		pairs.emplace_back("Instance.Name", off::Instance::Name);
		pairs.emplace_back("Instance.Parent", off::Instance::Parent);
		pairs.emplace_back("Instance.NameContainer", off::Instance::NameContainer);
		pairs.emplace_back("Instance.ClassName", off::Instance::ClassName);
		pairs.emplace_back("Instance.ClassBase", off::Instance::ClassBase);
		pairs.emplace_back("Instance.ClassDescriptor", off::Instance::ClassDescriptor);
		pairs.emplace_back("DataModel.Workspace", off::DataModel::Workspace);
		pairs.emplace_back("DataModel.GameLoaded", off::DataModel::GameLoaded);
		pairs.emplace_back("DataModel.ServerIP", off::DataModel::ServerIP);
		pairs.emplace_back("DataModel.ServerRegion", off::DataModel::ServerRegion);
		pairs.emplace_back("DataModel.ToRenderView1", off::DataModel::ToRenderView1);
		pairs.emplace_back("DataModel.ToRenderView2", off::DataModel::ToRenderView2);
		pairs.emplace_back("Workspace.CurrentCamera", off::Workspace::CurrentCamera);
		pairs.emplace_back("BasePart.Primitive", off::BasePart::Primitive);
		pairs.emplace_back("BasePart.Transparency", off::BasePart::Transparency);
		pairs.emplace_back("BasePart.MeshId", off::BasePart::MeshId);
		pairs.emplace_back("MeshPart.MeshId", off::MeshPart::MeshId);
		pairs.emplace_back("Primitive.Position", off::Primitive::Position);
		pairs.emplace_back("Player.LocalPlayer", off::Player::LocalPlayer);
		pairs.emplace_back("Player.Character", off::Player::Character);
		pairs.emplace_back("Player.ModelInstance", off::Player::ModelInstance);
		pairs.emplace_back("Humanoid.Health", off::Humanoid::Health);
		pairs.emplace_back("Lighting.Ambient", off::Lighting::Ambient);
		pairs.emplace_back("Lighting.OutdoorAmbient", off::Lighting::OutdoorAmbient);
		pairs.emplace_back("Lighting.ColorShift_Top", off::Lighting::ColorShift_Top);
		pairs.emplace_back("Lighting.ShadowColor", off::Lighting::ShadowColor);
		pairs.emplace_back("Lighting.Brightness", off::Lighting::Brightness);
		pairs.emplace_back("Lighting.FogColor", off::Lighting::FogColor);
		pairs.emplace_back("Lighting.FogEnd", off::Lighting::FogEnd);
		pairs.emplace_back("Lighting.FogStart", off::Lighting::FogStart);
		pairs.emplace_back("Stats.FrameTime", off::Stats::FrameTime);
		pairs.emplace_back("Sky.DrawCubeCallB", off::Sky::DrawCubeCallB);
		pairs.emplace_back("Sky.DrawAdv", off::Sky::DrawAdv);
		pairs.emplace_back("Sky.RangeLo", 0x42f8000ull);
		pairs.emplace_back("Sky.RangeHi", 0x4320000ull);
		pairs.emplace_back("TaskScheduler.Pointer", off::TaskScheduler::Pointer);
		pairs.emplace_back("TaskScheduler.JobStart", off::TaskScheduler::JobStart);
		pairs.emplace_back("TaskScheduler.JobEnd", off::TaskScheduler::JobEnd);
		pairs.emplace_back("TaskScheduler.JobName", off::TaskScheduler::JobName);
		pairs.emplace_back("TaskScheduler.MaxFPS", off::TaskScheduler::MaxFPS);
		pairs.emplace_back("FFlagList.Pointer", off::FFlagList::Pointer);
		pairs.emplace_back("FFlagList.ToFlag", off::FFlagList::ToFlag);
		pairs.emplace_back("FFlagList.ToValue", off::FFlagList::ToValue);
		return applyPairs(pairs);
	}

	inline int loadForRunningVersion(std::atomic<bool>* localReady = nullptr, DWORD pid = 0) {
		const std::string version = runningProcessVersion(pid);
		if (!version.empty()) {
			logMessage(LogLevel::Info, "offsets: detected Roblox build " + version);
		}

		Pairs collected;
		int cachedFiles = loadVersionCache(version, collected);
		if (cachedFiles == 0) {
			cachedFiles = loadLocal(collected);
		}
		const int localApplied = applyPairs(collected);
		if (localReady != nullptr) {
			localReady->store(true, std::memory_order_release);
		}

		int remoteApplied = 0;
		Pairs fetched;
		if (fetchRemote(version, fetched) > 0) {
			remoteApplied = applyPairs(fetched);
		}

		if (cachedFiles == 0 && localApplied + remoteApplied == 0) {
			logMessage(LogLevel::Warning, "offsets: no dump available, static fallbacks only");
		}
		return localApplied + remoteApplied;
	}

} // namespace dump
} // namespace leito
