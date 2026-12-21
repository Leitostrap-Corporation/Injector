#pragma once
#include "memory_offsets.hpp"
#include <thread>
#include <mutex>
#include <atomic>
#include <string>
#include <vector>
#include <utility>
#include <chrono>

namespace leito {

	class Watchdog {
	public:
		static Watchdog& instance() {
			static Watchdog watchdog;
			return watchdog;
		}

		Watchdog(const Watchdog&) = delete;
		Watchdog& operator=(const Watchdog&) = delete;

		bool start(const std::vector<std::pair<std::string, std::string>>& flags) {
			std::lock_guard<std::mutex> guard(lifecycleMutex_);

			{
				std::lock_guard<std::mutex> flagsGuard(flagsMutex_);
				flags_ = flags;
			}

			if (running_.load(std::memory_order_acquire)) {
				logMessage(LogLevel::Info, "watchdog already running, flags refreshed (" + std::to_string(flags.size()) + ")");
				return true;
			}

			if (worker_.joinable()) {
				worker_.join();
			}

			stopRequested_.store(false, std::memory_order_release);
			running_.store(true, std::memory_order_release);
			reapplied_.store(0, std::memory_order_relaxed);

			try {
				worker_ = std::thread(&Watchdog::threadBody, this);
			}
			catch (...) {
				running_.store(false, std::memory_order_release);
				logMessage(LogLevel::Error, "watchdog thread could not be started");
				return false;
			}

			logMessage(LogLevel::Info, "watchdog started with " + std::to_string(flags.size()) + " flags, interval 1000ms");
			return true;
		}

		bool stop() {
			std::lock_guard<std::mutex> guard(lifecycleMutex_);

			stopRequested_.store(true, std::memory_order_release);

			if (worker_.joinable()) {
				const bool wasSameThread = (std::this_thread::get_id() == worker_.get_id());
				if (!wasSameThread) {
					worker_.join();
				}
				else {
					worker_.detach();
				}
			}

			const bool wasRunning = running_.exchange(false, std::memory_order_acq_rel);
			if (wasRunning) {
				logMessage(LogLevel::Info, "watchdog stopped");
			}
			return wasRunning;
		}

		void requestStop() {
			stopRequested_.store(true, std::memory_order_release);
		}

		bool isRunning() const {
			return running_.load(std::memory_order_acquire);
		}

		int reappliedCount() const {
			return reapplied_.load(std::memory_order_relaxed);
		}

		std::size_t flagCount() {
			std::lock_guard<std::mutex> guard(flagsMutex_);
			return flags_.size();
		}

	private:
		Watchdog() = default;

		~Watchdog() {
			stopRequested_.store(true, std::memory_order_release);
			if (worker_.joinable()) {
				worker_.join();
			}
		}

		static void pinModule(HMODULE& moduleOut) {
			moduleOut = nullptr;
			GetModuleHandleExW(
				GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS,
				reinterpret_cast<LPCWSTR>(reinterpret_cast<void*>(&Watchdog::pinModule)),
				&moduleOut);
		}

		void threadBody() {
			HMODULE pinned = nullptr;
			pinModule(pinned);

			logMessage(LogLevel::Info, "watchdog loop entered");

			while (!stopRequested_.load(std::memory_order_acquire)) {
				for (int slice = 0; slice < 10; ++slice) {
					if (stopRequested_.load(std::memory_order_acquire)) {
						break;
					}
					std::this_thread::sleep_for(std::chrono::milliseconds(100));
				}
				if (stopRequested_.load(std::memory_order_acquire)) {
					break;
				}

				MemoryOffsets& offsets = MemoryOffsets::instance();
				if (!offsets.isAttached()) {
					logMessage(LogLevel::Warning, "watchdog: target process is not reachable, stopping");
					break;
				}

				std::vector<std::pair<std::string, std::string>> snapshot;
				{
					std::lock_guard<std::mutex> guard(flagsMutex_);
					snapshot = flags_;
				}
				if (snapshot.empty()) {
					continue;
				}

				int reapplied = 0;
				int unresolved = 0;

				for (const auto& entry : snapshot) {
					bool changed = false;
					if (offsets.verifyAndReapply(entry.first, entry.second, changed)) {
						if (changed) {
							++reapplied;
							reapplied_.fetch_add(1, std::memory_order_relaxed);
							logMessage(LogLevel::Info, "watchdog fixed " + entry.first + "=" + entry.second);
						}
					}
					else {
						++unresolved;
					}
				}

				if (reapplied > 0) {
					logMessage(LogLevel::Info,
						"watchdog reapplied " + std::to_string(reapplied) +
						" flags (unresolved=" + std::to_string(unresolved) + ")");
				}
			}

			running_.store(false, std::memory_order_release);
			logMessage(LogLevel::Info, "watchdog loop exited");

			if (pinned != nullptr) {
				FreeLibrary(pinned);
			}
		}

		std::thread worker_;
		std::mutex lifecycleMutex_;
		std::mutex flagsMutex_;
		std::vector<std::pair<std::string, std::string>> flags_;
		std::atomic<bool> running_{ false };
		std::atomic<bool> stopRequested_{ false };
		std::atomic<int> reapplied_{ 0 };
	};

}
