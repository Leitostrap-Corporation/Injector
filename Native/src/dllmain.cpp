#include "driver.hpp"
#include "json.hpp"
#include "memory_offsets.hpp"
#include "offsets_loader.hpp"
#include "outtop.hpp"
#include "watchdog.hpp"

#include <cstdlib>
#include <fstream>
#include <iterator>
#include <mutex>
#include <string>
#include <thread>
#include <vector>
#include <utility>
#include <atomic>

namespace {

	HMODULE g_moduleHandle = nullptr;
	std::atomic<bool> g_initialized{ false };
	std::atomic<bool> g_injectedEver{ false };
	std::atomic<bool> g_shuttingDown{ false };
	std::atomic<bool> g_offsetsLoading{ false };
	std::string g_loadedVersion;
	std::mutex g_versionMutex;

	void startOffsetsLoad(DWORD pid) {
		const std::string ver = leito::dump::runningProcessVersion(pid);
		{
			std::lock_guard<std::mutex> guard(g_versionMutex);
			if (!ver.empty() && ver == g_loadedVersion) {
				return;
			}
			if (g_offsetsLoading.exchange(true, std::memory_order_acq_rel)) {
				return;
			}
			g_loadedVersion = ver;
		}
		try {
			std::thread([pid]() {
				leito::dump::loadForRunningVersion(nullptr, pid);
				g_offsetsLoading.store(false, std::memory_order_release);
			}).detach();
		}
		catch (...) {
			g_offsetsLoading.store(false, std::memory_order_release);
			leito::logMessage(leito::LogLevel::Warning, "offset loader thread unavailable");
		}
	}

	std::string toHexString(std::uint64_t value) {
		return lsjson::hexPointer(value);
	}

	bool copyToBuffer(const std::string& text, char* out, int outSize) {
		if (out == nullptr || outSize <= 0) {
			return false;
		}
		const std::size_t capacity = static_cast<std::size_t>(outSize);
		const std::size_t length = text.size();
		if (length >= capacity) {
			const std::size_t copyLength = capacity - 1;
			if (copyLength > 0) {
				std::memcpy(out, text.data(), copyLength);
			}
			out[capacity - 1] = '\0';
			return false;
		}
		std::memcpy(out, text.data(), length);
		out[length] = '\0';
		return true;
	}

	bool parseFlagsJson(const char* json, std::vector<std::pair<std::string, std::string>>& out) {
		out.clear();
		if (json == nullptr) {
			return false;
		}

		std::vector<lsjson::Entry> entries;
		if (!lsjson::parseFlexible(json, entries)) {
			return false;
		}

		out.reserve(entries.size());
		for (const auto& entry : entries) {
			if (entry.key.empty() || entry.key.size() > lsjson::kMaxKeyLength) {
				continue;
			}
			out.emplace_back(entry.key, entry.value);
		}
		return true;
	}

	// Applies every pair and records the ones that actually landed so the
	// caller can publish them to the outtop report.
	int applyFlagsVector(const std::vector<std::pair<std::string, std::string>>& flags,
		std::vector<std::pair<std::string, std::string>>* appliedOut = nullptr) {
		if (flags.empty()) {
			return 0;
		}

		leito::MemoryOffsets& offsets = leito::MemoryOffsets::instance();
		int applied = 0;

		for (const auto& entry : flags) {
			bool written = false;

			const std::vector<std::pair<std::string, std::string>> single = { entry };
			const leito::InjectionResult bulk = offsets.injectFlags(single);
			if (bulk.applied > 0) {
				written = true;
			}

			if (!written) {
				written = offsets.applyFlag(entry.first, entry.second);
			}

			if (written) {
				++applied;
				if (appliedOut != nullptr) {
					appliedOut->push_back(entry);
				}
			}
		}

		return applied;
	}

}

extern "C" __declspec(dllexport) int LS_Initialize() {
	std::atomic<bool>& initialized = g_initialized;
	if (!initialized.exchange(true, std::memory_order_acq_rel)) {
		leito::logMessage(leito::LogLevel::Info, "Leitostrap native core initialized");
		leito::MemoryOffsets::instance().seedDefaultOffsets();
	}
	return 1;
}

extern "C" __declspec(dllexport) int LS_Attach() {
	LS_Initialize();

	if (g_shuttingDown.load(std::memory_order_acquire)) {
		return 0;
	}

	leito::MemoryOffsets& offsets = leito::MemoryOffsets::instance();
	if (!offsets.attach()) {
		leito::logMessage(leito::LogLevel::Warning, "attach reported failure");
		return 0;
	}

	offsets.seedDefaultOffsets();
	leito::dump::seedFallbacks();
	startOffsetsLoad(offsets.processId());
	g_injectedEver.store(true, std::memory_order_release);
	return 1;
}

extern "C" __declspec(dllexport) int LS_AttachPid(unsigned long pid) {
	LS_Initialize();

	if (g_shuttingDown.load(std::memory_order_acquire) || pid == 0) {
		return 0;
	}

	leito::MemoryOffsets& offsets = leito::MemoryOffsets::instance();
	if (!offsets.attach(static_cast<DWORD>(pid))) {
		leito::logMessage(leito::LogLevel::Warning, "attach pid reported failure");
		return 0;
	}

	offsets.seedDefaultOffsets();
	leito::dump::seedFallbacks();
	startOffsetsLoad(offsets.processId());
	g_injectedEver.store(true, std::memory_order_release);
	return 1;
}

extern "C" __declspec(dllexport) void LS_Detach() {
	leito::Watchdog::instance().stop();
	leito::MemoryOffsets::instance().detach();
	leito::logMessage(leito::LogLevel::Info, "detach completed");
}

extern "C" __declspec(dllexport) int LS_IsAttached() {
	return leito::MemoryOffsets::instance().isAttached() ? 1 : 0;
}

extern "C" __declspec(dllexport) int LS_IsInjected() {
	if (!g_injectedEver.load(std::memory_order_acquire)) {
		return 0;
	}
	return leito::MemoryOffsets::instance().isAttached() ? 1 : 0;
}

extern "C" __declspec(dllexport) int LS_SetOffset(const char* key, unsigned long long value) {
	if (key == nullptr) {
		return 0;
	}
	const std::string name(key);
	if (name.empty() || name.size() > lsjson::kMaxKeyLength) {
		return 0;
	}

	leito::MemoryOffsets::instance().setOffset(name, static_cast<std::uint64_t>(value));
	leito::logMessage(leito::LogLevel::Info, "offset set " + name + " = " + toHexString(static_cast<std::uint64_t>(value)));
	return 1;
}

extern "C" __declspec(dllexport) int LS_LoadOffsetsJson(const char* json) {
	if (json == nullptr) {
		return 0;
	}

	std::vector<lsjson::Entry> entries;
	if (!lsjson::parseFlatObject(json, entries)) {
		leito::logMessage(leito::LogLevel::Error, "offset json rejected");
		return 0;
	}

	std::vector<std::pair<std::string, std::uint64_t>> parsed;
	parsed.reserve(entries.size());

	for (const auto& entry : entries) {
		unsigned long long value = 0;
		if (!lsjson::parseUnsigned(entry.value, value)) {
			continue;
		}
		parsed.emplace_back(entry.key, static_cast<std::uint64_t>(value));
	}

	if (parsed.empty()) {
		return 0;
	}

	leito::MemoryOffsets::instance().mergeOffsets(parsed);
	leito::logMessage(leito::LogLevel::Info, "loaded " + std::to_string(parsed.size()) + " offsets from json");
	return static_cast<int>(parsed.size());
}

extern "C" __declspec(dllexport) int LS_ApplyFlag(const char* name, const char* value) {
	if (name == nullptr || value == nullptr) {
		return 0;
	}
	const std::string flagName(name);
	const std::string flagValue(value);
	if (flagName.empty() || flagName.size() > lsjson::kMaxKeyLength) {
		return 0;
	}
	if (flagValue.size() > lsjson::kMaxValueLength) {
		return 0;
	}

	const bool written = leito::MemoryOffsets::instance().applyFlag(flagName, flagValue);
	leito::logMessage(written ? leito::LogLevel::Info : leito::LogLevel::Warning,
		std::string("apply flag ") + flagName + " -> " + (written ? "ok" : "failed"));
	return written ? 1 : 0;
}

extern "C" __declspec(dllexport) int LS_ApplyFlagsJson(const char* json) {
	std::vector<std::pair<std::string, std::string>> flags;
	if (!parseFlagsJson(json, flags)) {
		leito::logMessage(leito::LogLevel::Error, "flag json rejected");
		return 0;
	}
	if (flags.empty()) {
		return 0;
	}

	if (!leito::MemoryOffsets::instance().isAttached()) {
		if (LS_Attach() == 0) {
			leito::logMessage(leito::LogLevel::Error, "cannot apply flags without an attach");
			return 0;
		}
	}

	std::vector<std::pair<std::string, std::string>> appliedFlags;
	appliedFlags.reserve(flags.size());
	const int applied = applyFlagsVector(flags, &appliedFlags);
	leito::logMessage(leito::LogLevel::Info, "applied " + std::to_string(applied) + "/" + std::to_string(flags.size()) + " flags");

	// Publish the fixed set to %LocalAppData%\Leitostrap\outtop. On a total
	// miss (0/N) the previous report stays untouched so a failed attach never
	// blanks a good list.
	if (!appliedFlags.empty()) {
		leito::outtop::write(appliedFlags);
	}
	return applied;
}

extern "C" __declspec(dllexport) int LS_StartWatchdog(const char* flagsJson) {
	std::vector<std::pair<std::string, std::string>> flags;
	if (!parseFlagsJson(flagsJson, flags)) {
		leito::logMessage(leito::LogLevel::Error, "watchdog json rejected");
		return 0;
	}
	if (flags.empty()) {
		return 0;
	}

	if (!leito::MemoryOffsets::instance().isAttached()) {
		if (LS_Attach() == 0) {
			leito::logMessage(leito::LogLevel::Error, "watchdog needs an attached process");
			return 0;
		}
	}

	const bool started = leito::Watchdog::instance().start(flags);
	// The watchdog holds the same set it keeps alive: mirror it to outtop so
	// the report matches what is being defended.
	if (started) {
		leito::outtop::write(flags);
	}
	return started ? 1 : 0;
}

extern "C" __declspec(dllexport) int LS_StopWatchdog() {
	leito::Watchdog::instance().stop();
	return 1;
}

extern "C" __declspec(dllexport) int LS_GetStatusJson(char* out, int outSize) {
	if (out == nullptr || outSize <= 1) {
		return 0;
	}

	leito::MemoryOffsets& offsets = leito::MemoryOffsets::instance();
	const bool attached = offsets.isAttached();
	const bool injected = attached && g_injectedEver.load(std::memory_order_acquire);
	const bool watchdog = leito::Watchdog::instance().isRunning();
	const int applied = offsets.appliedCount();
	const int reapplied = leito::Watchdog::instance().reappliedCount();
	const std::string lastError = offsets.lastError();

	std::string json;
	json.reserve(320);
	json.append("{\"attached\":");
	json.append(attached ? "true" : "false");
	json.append(",\"injected\":");
	json.append(injected ? "true" : "false");
	json.append(",\"watchdog\":");
	json.append(watchdog ? "true" : "false");
	json.append(",\"pid\":");
	json.append(std::to_string(static_cast<unsigned long>(attached ? offsets.processId() : 0)));
	json.append(",\"base\":\"");
	json.append(toHexString(attached ? offsets.moduleBase() : 0));
	json.append("\",\"applied\":");
	json.append(std::to_string(applied));
	json.append(",\"watchdogReapplied\":");
	json.append(std::to_string(reapplied));
	json.append(",\"lastError\":\"");
	json.append(lsjson::escapeJson(lastError));
	json.append("\"}");

	const bool complete = copyToBuffer(json, out, outSize);
	if (!complete) {
		leito::logMessage(leito::LogLevel::Warning, "status json truncated by caller buffer");
		return 0;
	}
	return 1;
}

extern "C" __declspec(dllexport) int LS_PollLog(char* out, int outSize) {
	if (out == nullptr || outSize <= 1) {
		return 0;
	}

	std::string line;
	if (!leito::popLogMessage(line)) {
		out[0] = '\0';
		return 0;
	}

	copyToBuffer(line, out, outSize);
	return 1;
}

extern "C" __declspec(dllexport) int LS_GetTelemetryJson(char* out, int outSize) {
	if (out == nullptr || outSize <= 1) {
		return 0;
	}
	leito::MemoryOffsets& offsets = leito::MemoryOffsets::instance();
	if (!offsets.isAttached()) {
		if (LS_Attach() == 0) {
			return 0;
		}
	}

	auto offVal = [&](const char* key, std::uint64_t fallback) -> std::uint64_t {
		std::uint64_t v = 0;
		return offsets.offsetLookup(key, v) && v != 0 ? v : fallback;
	};

	const std::uint64_t base = offsets.moduleBase();
	if (base == 0) {
		return 0;
	}

	std::uint64_t fakeDm = 0;
	std::uint64_t dm = 0;
	if (offsets.readUInt64(base + offVal("FakeDataModel.Pointer", 0x940d350ull), fakeDm) && fakeDm != 0) {
		offsets.readUInt64(fakeDm + offVal("FakeDataModel.RealDataModel", 0x1f8ull), dm);
	}
	if (dm == 0) {
		std::uint64_t ve = 0;
		if (offsets.readUInt64(base + offVal("VisualEngine.Pointer", 0x8e87878ull), ve) && ve != 0) {
			std::uint64_t vefdm = 0;
			if (offsets.readUInt64(ve + offVal("VisualEngine.FakeDataModel", 0xaf0ull), vefdm) && vefdm != 0) {
				offsets.readUInt64(vefdm + offVal("FakeDataModel.RealDataModel", 0x1f8ull), dm);
			}
		}
	}
	if (dm == 0) {
		return 0;
	}

	std::string serverIp;
	std::string serverRegion;
	offsets.readRobloxString(dm + offVal("DataModel.ServerIP", 0x5d0ull), serverIp);
	offsets.readRobloxString(dm + offVal("DataModel.ServerRegion", 0x318ull), serverRegion);

	int fps = 0;
	int dataPingMs = -1;
	const std::uint64_t csOff = offVal("Instance.ChildrenStart", 0x70ull);
	const std::uint64_t ceOff = offVal("Instance.ChildrenEnd", 0x8ull);
	const std::uint64_t ncOff = offVal("Instance.NameContainer", 0x68ull);
	const std::uint64_t nmOff = offVal("Instance.Name", 0x68ull);

	auto readInstName = [&](std::uint64_t inst, std::string& outName) -> bool {
		outName.clear();
		std::uint64_t nc = 0;
		if (!offsets.readUInt64(inst + ncOff, nc) || nc == 0) return false;
		if (offsets.readRobloxString(nc, outName) && !outName.empty()) return true;
		if (nmOff != 0 && nmOff != ncOff) {
			return offsets.readRobloxString(nc + nmOff, outName) && !outName.empty();
		}
		return false;
	};

	auto readDoubleAt = [&](std::uint64_t addr, double& valOut) -> bool {
		std::uint64_t raw = 0;
		if (!offsets.readUInt64(addr, raw)) return false;
		std::memcpy(&valOut, &raw, sizeof(valOut));
		return std::isfinite(valOut);
	};

	auto findChildByName = [&](std::uint64_t parent, const char* target) -> std::uint64_t {
		std::uint64_t s = 0;
		if (!offsets.readUInt64(parent + csOff, s) || s == 0) return 0;
		std::uint64_t beg = 0, end = 0;
		if (!offsets.readUInt64(s, beg) || !offsets.readUInt64(s + ceOff, end) || beg == 0 || end < beg) return 0;
		if (end > beg + 512ull * 0x10ull) end = beg + 512ull * 0x10ull;
		for (std::uint64_t c = beg; c <= end; c += 0x10ull) {
			std::uint64_t ch = 0;
			if (!offsets.readUInt64(c, ch) || ch == 0) continue;
			std::string nm;
			if (readInstName(ch, nm) && nm == target) return ch;
		}
		return 0;
	};

	const std::uint64_t statsInst = findChildByName(dm, "Stats");
	if (statsInst != 0) {
		const std::uint64_t frm = findChildByName(statsInst, "FrameRateManager");
		if (frm != 0) {
			double dfps = 0.0;
			if (readDoubleAt(frm + 0x110ull, dfps) && dfps > 1.0 && dfps < 5000.0) {
				fps = static_cast<int>(dfps + 0.5);
			}
			if (fps <= 0) {
				const std::uint64_t avgFps = findChildByName(frm, "AverageFPS");
				if (avgFps != 0 && readDoubleAt(avgFps + 0x98ull, dfps) && dfps > 1.0 && dfps < 5000.0) {
					fps = static_cast<int>(dfps + 0.5);
				}
			}
		}
		if (fps <= 0) {
			float ft = 0.0f;
			if (offsets.readFloat(statsInst + offVal("Stats.FrameTime", 0x1e8ull), ft) && ft > 0.0004f && ft < 2.0f) {
				fps = static_cast<int>(1.0f / ft + 0.5f);
			}
		}

		const std::uint64_t perf = findChildByName(statsInst, "PerformanceStats");
		if (perf != 0) {
			const std::uint64_t pingItem = findChildByName(perf, "Ping");
			if (pingItem != 0) {
				double dp = 0.0;
				if (readDoubleAt(pingItem + 0x98ull, dp) && dp > 0.5 && dp < 9999.0) {
					dataPingMs = static_cast<int>(dp + 0.5);
				}
				else if (readDoubleAt(pingItem + 0x178ull, dp) && dp > 0.5 && dp < 9999.0) {
					dataPingMs = static_cast<int>(dp + 0.5);
				}
			}
		}
		if (dataPingMs <= 0) {
			const std::uint64_t net = findChildByName(statsInst, "Network");
			const std::uint64_t ssi = net ? findChildByName(net, "ServerStatsItem") : 0;
			const std::uint64_t dpItem = ssi ? findChildByName(ssi, "Data Ping") : 0;
			if (dpItem != 0) {
				double dp = 0.0;
				if (readDoubleAt(dpItem + 0x98ull, dp) && dp > 0.5 && dp < 9999.0) {
					dataPingMs = static_cast<int>(dp + 0.5);
				}
				else if (readDoubleAt(dpItem + 0xc8ull, dp) && dp > 0.5 && dp < 9999.0) {
					dataPingMs = static_cast<int>(dp + 0.5);
				}
			}
		}
	}

	std::string json;
	json.reserve(224);
	json.append("{\"fps\":");
	json.append(std::to_string(fps));
	json.append(",\"pingMs\":");
	json.append(std::to_string(dataPingMs));
	json.append(",\"serverIp\":\"");
	json.append(lsjson::escapeJson(serverIp));
	json.append("\",\"serverRegion\":\"");
	json.append(lsjson::escapeJson(serverRegion));
	json.append("\"}");

	return copyToBuffer(json, out, outSize) ? 1 : 0;
}

namespace {

	// Injected copy living inside RobloxPlayerBeta: replay the flag set the
	// host app staged to %LocalAppData%\Leitostrap\inprocess_flags.json before
	// launch, so the client applies its own flags even when the out-of-process
	// handle path is unavailable. Worker thread only - never under the loader
	// lock; the file is deliberately read here so the path exists at spawn.
	void startInProcessApply() {
		const char* local = std::getenv("LOCALAPPDATA");
		if (local == nullptr) {
			return;
		}
		const std::string path = std::string(local) + "\\Leitostrap\\inprocess_flags.json";
		std::ifstream input(path, std::ios::binary);
		if (!input) {
			return;
		}
		const std::string json((std::istreambuf_iterator<char>(input)), std::istreambuf_iterator<char>());
		if (json.empty()) {
			return;
		}
		if (LS_Attach() == 0) {
			leito::logMessage(leito::LogLevel::Warning, "in-process apply could not attach");
			return;
		}
		LS_ApplyFlagsJson(json.c_str());
		LS_StartWatchdog(json.c_str());
		leito::logMessage(leito::LogLevel::Info, "in-process apply started");
	}

	bool runningInsideRoblox() {
		wchar_t modulePath[MAX_PATH] = {};
		if (GetModuleFileNameW(g_moduleHandle, modulePath, MAX_PATH) == 0) {
			return false;
		}
		return wcsstr(modulePath, L"RobloxPlayerBeta.exe") != nullptr;
	}
}

BOOL APIENTRY DllMain(HMODULE module, DWORD reason, LPVOID reserved) {
	UNREFERENCED_PARAMETER(reserved);

	switch (reason) {
	case DLL_PROCESS_ATTACH:
		g_moduleHandle = module;
		DisableThreadLibraryCalls(module);
		if (runningInsideRoblox()) {
			// Fire-and-forget: the worker runs once the loader lock is released.
			HANDLE worker = CreateThread(nullptr, 0, [](LPVOID) -> DWORD {
				startInProcessApply();
				return 0;
			}, nullptr, 0, nullptr);
			if (worker != nullptr) {
				CloseHandle(worker);
			}
		}
		break;
	case DLL_PROCESS_DETACH:
		g_shuttingDown.store(true, std::memory_order_release);
		leito::Watchdog::instance().requestStop();
		break;
	default:
		break;
	}
	return TRUE;
}
