#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <shellapi.h>
#include <commdlg.h>
#include <d3d11.h>
#include <string>
#include <thread>
#include <mutex>
#include <vector>
#include <deque>
#include <fstream>

#pragma comment(lib, "comdlg32.lib")

#include "imgui.h"
#include "imgui_impl_win32.h"
#include "imgui_impl_dx11.h"

#include "fflags/config.h"
#include "fflags/utils.h"
#include "fflags/persistence.h"
#include "fflags/roblox.h"
#include "fflags/memory.h"
#include "fflags/offsets.h"
#include "fflags/flags.h"
#include <nlohmann/json.hpp>

static ID3D11Device*            g_pd3d_device = nullptr;
static ID3D11DeviceContext*     g_pd3d_context = nullptr;
static IDXGISwapChain*          g_swap_chain = nullptr;
static ID3D11RenderTargetView*  g_rtv = nullptr;
static bool                     g_running = true;
static HWND                     g_hwnd = nullptr;

static bool     g_dragging = false;
static POINT    g_drag_start = {};
static ImVec2   g_drag_imgui_start = {};

static bool g_roblox_connected = false;
static std::string g_roblox_version;
static int g_offsets_count = 0;
static bool g_offsets_loaded = false;
static fflags::OffsetMap g_offsets;
static fflags::ProcessMemory g_pm;

static std::unordered_map<std::string, std::string> g_flags;

static std::deque<std::string> g_log_buffer;
static std::mutex g_log_mutex;
static constexpr int MAX_LOG_LINES = 200;

static int g_last_inject_success = 0;
static int g_last_inject_failed = 0;

static bool g_reapply_enabled = true;
static std::atomic<bool> g_reapply_running{false};
static std::thread g_reapply_thread;

static std::atomic<bool> g_smart_injecting{false};

static bool g_outdated = false;
static std::string g_latest_version;
static bool g_wrong_order = false;

void push_log(const std::string& msg, const std::string& level = "INFO") {
    auto ts = []() -> std::string {
        auto now = std::time(nullptr);
        char buf[16];
        std::strftime(buf, sizeof(buf), "%H:%M:%S", std::localtime(&now));
        return buf;
    }();
    std::string line = "[" + ts + "] [" + level + "] " + msg;
    std::lock_guard<std::mutex> lock(g_log_mutex);
    g_log_buffer.push_back(line);
    if ((int)g_log_buffer.size() > MAX_LOG_LINES)
        g_log_buffer.pop_front();
}

extern IMGUI_IMPL_API LRESULT ImGui_ImplWin32_WndProcHandler(HWND hWnd, UINT msg, WPARAM wParam, LPARAM lParam);

LRESULT WINAPI WndProc(HWND hWnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    if (ImGui_ImplWin32_WndProcHandler(hWnd, msg, wParam, lParam))
        return true;

    switch (msg) {
    case WM_MOUSEMOVE: {
        if (g_dragging) {
            POINT pt;
            GetCursorPos(&pt);
            SetWindowPos(hWnd, nullptr, pt.x - g_drag_start.x, pt.y - g_drag_start.y,
                         0, 0, SWP_NOSIZE | SWP_NOZORDER);
        }
        break;
    }
    case WM_LBUTTONUP: {
        if (g_dragging) {
            g_dragging = false;
            ReleaseCapture();
        }
        break;
    }
    case WM_SIZE:
        if (g_pd3d_device && wParam != SIZE_MINIMIZED) {
            if (g_rtv) g_rtv->Release();
            g_swap_chain->ResizeBuffers(0, (UINT)LOWORD(lParam), (UINT)HIWORD(lParam), DXGI_FORMAT_UNKNOWN, 0);
            ID3D11Texture2D* back_buffer = nullptr;
            g_swap_chain->GetBuffer(0, IID_PPV_ARGS(&back_buffer));
            g_pd3d_device->CreateRenderTargetView(back_buffer, nullptr, &g_rtv);
            if (back_buffer) back_buffer->Release();
        }
        return 0;
    case WM_DESTROY:
        g_running = false;
        PostQuitMessage(0);
        return 0;
    }
    return DefWindowProcW(hWnd, msg, wParam, lParam);
}

bool create_device_d3d(HWND hWnd) {
    DXGI_SWAP_CHAIN_DESC sd{};
    sd.BufferCount = 2;
    sd.BufferDesc.Format = DXGI_FORMAT_R8G8B8A8_UNORM;
    sd.BufferDesc.RefreshRate.Numerator = 60;
    sd.BufferDesc.RefreshRate.Denominator = 1;
    sd.Flags = DXGI_SWAP_CHAIN_FLAG_ALLOW_MODE_SWITCH;
    sd.BufferUsage = DXGI_USAGE_RENDER_TARGET_OUTPUT;
    sd.OutputWindow = hWnd;
    sd.SampleDesc.Count = 1;
    sd.Windowed = TRUE;
    sd.SwapEffect = DXGI_SWAP_EFFECT_DISCARD;

    D3D_FEATURE_LEVEL feature_level;
    const D3D_FEATURE_LEVEL levels[2] = { D3D_FEATURE_LEVEL_11_0, D3D_FEATURE_LEVEL_10_0 };

    if (D3D11CreateDeviceAndSwapChain(nullptr, D3D_DRIVER_TYPE_HARDWARE, nullptr, 0,
        levels, 2, D3D11_SDK_VERSION, &sd, &g_swap_chain, &g_pd3d_device, &feature_level, &g_pd3d_context) != S_OK)
        return false;

    ID3D11Texture2D* back_buffer = nullptr;
    g_swap_chain->GetBuffer(0, IID_PPV_ARGS(&back_buffer));
    g_pd3d_device->CreateRenderTargetView(back_buffer, nullptr, &g_rtv);
    if (back_buffer) back_buffer->Release();
    return true;
}

void clear_injected_flags() {
    try {
        const char* local = std::getenv("LOCALAPPDATA");
        if (local) {
            std::string path = std::string(local) + "\\fflags\\injected_flags.json";
            DeleteFileA(path.c_str());
        }
    } catch (...) {}
}

void cleanup_d3d() {
    if (g_rtv) g_rtv->Release();
    if (g_swap_chain) g_swap_chain->Release();
    if (g_pd3d_context) g_pd3d_context->Release();
    if (g_pd3d_device) g_pd3d_device->Release();
}

void monitor_thread() {
    while (g_running) {
        auto pid = fflags::find_roblox_pid();
        if (pid) {
            if (!g_roblox_connected) {
                if (g_pm.attach(*pid)) {
                    g_roblox_connected = true;
                    push_log("Attached to Roblox (PID: " + std::to_string(*pid) + ")", "OK");
                    auto ver = fflags::get_roblox_version_string();
                    if (ver) {
                        g_roblox_version = *ver;
                        push_log("Version: " + g_roblox_version, "INFO");
                        auto offsets = fflags::fetch_offsets(g_roblox_version);
                        if (offsets) {
                            g_offsets = *offsets;
                            g_offsets_count = (int)g_offsets.size();
                            g_offsets_loaded = true;
                            push_log("Loaded " + std::to_string(g_offsets_count) + " offsets", "OK");
                        } else {
                            g_offsets_loaded = false;
                            push_log("Update Roblox (no offsets for " + g_roblox_version + ")", "WARN");
                        }
                    }
                }
            }
        } else {
            if (g_roblox_connected) {
                g_pm.detach();
                g_roblox_connected = false;
                g_offsets_loaded = false;
                g_wrong_order = false;
                clear_injected_flags();
                push_log("Roblox disconnected", "WARN");
            }
        }
        Sleep(fflags::MONITOR_POLL_MS);
    }
}

void reapply_thread_fn() {
    while (g_reapply_running) {
        std::this_thread::sleep_for(std::chrono::seconds(2));
        if (!g_reapply_running || !g_roblox_connected || !g_offsets_loaded || g_flags.empty())
            continue;

        int reapplied = 0;
        for (auto& [name, desired] : g_flags) {
            std::string clean = fflags::clean_flag_prefix(name);
            auto it = g_offsets.find(clean);
            if (it == g_offsets.end()) continue;

            uintptr_t address = g_pm.base_address() + it->second;
            int32_t current = g_pm.read_int(address);

            int32_t expected = 0;
            std::string lower = desired;
            std::transform(lower.begin(), lower.end(), lower.begin(), ::tolower);
            if (lower == "true" || lower == "1") expected = 1;
            else if (lower == "false" || lower == "0") expected = 0;
            else try { expected = std::stoi(desired); } catch (...) { continue; }

            if (current != expected) {
                auto [ok, err] = g_pm.write_flag(address, expected);
                if (ok) reapplied++;
            }
        }

        if (reapplied > 0)
            push_log("Reapplied " + std::to_string(reapplied) + " reset flags", "OK");
    }
}

void check_version() {
    std::string remote = fflags::http_get(fflags::VERSION_CHECK_URL);
    if (remote.empty()) return;
    while (!remote.empty() && (remote.back() == '\n' || remote.back() == '\r'))
        remote.pop_back();

    g_latest_version = remote;

    auto parse_semver = [](const std::string& v) -> std::tuple<int,int,int> {
        int a = 0, b = 0, c = 0;
        sscanf_s(v.c_str(), "%d.%d.%d", &a, &b, &c);
        return {a, b, c};
    };

    auto [ma1, mi1, pa1] = parse_semver(fflags::VERSION);
    auto [ma2, mi2, pa2] = parse_semver(remote);

    if (ma2 > ma1 || (ma2 == ma1 && mi2 > mi1) || (ma2 == ma1 && mi2 == mi1 && pa2 > pa1)) {
        g_outdated = true;
        push_log("Outdated! Latest: " + remote, "WARN");
    }
}

void render_ui() {
    ImGui::SetNextWindowPos(ImVec2(0, 0));
    ImGui::SetNextWindowSize(ImGui::GetIO().DisplaySize);

    ImGuiWindowFlags flags =
        ImGuiWindowFlags_NoTitleBar | ImGuiWindowFlags_NoResize |
        ImGuiWindowFlags_NoMove | ImGuiWindowFlags_NoScrollbar |
        ImGuiWindowFlags_NoCollapse | ImGuiWindowFlags_NoBringToFrontOnFocus;

    ImGui::PushStyleVar(ImGuiStyleVar_WindowPadding, ImVec2(16, 16));
    ImGui::PushStyleColor(ImGuiCol_WindowBg, IM_COL32(6, 6, 9, 255));
    ImGui::PushStyleColor(ImGuiCol_Text, IM_COL32(228, 229, 240, 255));

    ImGui::Begin("##main", nullptr, flags);

    ImGui::TextColored(ImVec4(1.0f, 0.55f, 0.0f, 1.0f), "%s v%s", fflags::APP_NAME, fflags::VERSION);

    // Drag: detect click on empty space using ImGui mouse API
    if (ImGui::IsWindowHovered() && !ImGui::IsAnyItemHovered() && ImGui::IsMouseClicked(0) && !g_dragging) {
        POINT pt;
        GetCursorPos(&pt);
        RECT rc;
        GetWindowRect(g_hwnd, &rc);
        g_drag_start = { pt.x - rc.left, pt.y - rc.top };
        g_dragging = true;
        SetCapture(g_hwnd);
    }

    ImGui::SameLine(ImGui::GetWindowWidth() - 60);
    ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.8f, 0.2f, 0.2f, 0.8f));
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(1.0f, 0.3f, 0.3f, 1.0f));
    if (ImGui::SmallButton("X##close")) {
        g_running = false;
        PostMessage(g_hwnd, WM_CLOSE, 0, 0);
    }
    ImGui::PopStyleColor(2);
    ImGui::SameLine(ImGui::GetWindowWidth() - 100);
    if (ImGui::SmallButton("_##min")) {
        ShowWindow(g_hwnd, SW_MINIMIZE);
    }

    ImGui::SameLine(ImGui::GetWindowWidth() - 220);
    ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.7f, 0.15f, 0.15f, 0.8f));
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.9f, 0.2f, 0.2f, 1.0f));
    if (ImGui::SmallButton("Kill Roblox")) {
        auto pid = fflags::find_roblox_pid();
        if (pid) {
            HANDLE hProc = OpenProcess(PROCESS_TERMINATE, FALSE, *pid);
            if (hProc) {
                TerminateProcess(hProc, 0);
                CloseHandle(hProc);
                push_log("Killed Roblox (PID: " + std::to_string(*pid) + ")", "OK");
            } else {
                push_log("Failed to open Roblox process", "ERROR");
            }
        } else {
            push_log("Roblox not running", "WARN");
        }
    }
    ImGui::PopStyleColor(2);

    ImGui::SameLine(ImGui::GetWindowWidth() - 440);
    ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.0f, 0.6f, 0.3f, 0.8f));
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.0f, 0.8f, 0.4f, 1.0f));
    if (ImGui::SmallButton("Inject")) {
        if (!g_roblox_connected) {
            push_log("Roblox not connected", "ERROR");
        } else if (!g_offsets_loaded) {
            push_log("No offsets loaded", "ERROR");
        } else {
            push_log("Injecting " + std::to_string(g_flags.size()) + " flags...", "INFO");
            auto result = fflags::inject_flags(g_pm, g_offsets, g_flags);
            g_last_inject_success = result.success;
            g_last_inject_failed = result.failed;
            for (auto& e : result.errors)
                push_log(e, "WARN");
            push_log("Result: " + std::to_string(result.success) + " OK, " +
                     std::to_string(result.failed) + " failed",
                     result.failed > 0 ? "WARN" : "OK");
        }
    }
    ImGui::PopStyleColor(2);

    ImGui::SameLine(ImGui::GetWindowWidth() - 660);
    ImGui::PushStyleColor(ImGuiCol_Button, ImVec4(0.0f, 0.45f, 0.7f, 0.8f));
    ImGui::PushStyleColor(ImGuiCol_ButtonHovered, ImVec4(0.0f, 0.6f, 0.9f, 1.0f));
    if (ImGui::SmallButton("Smart Inject") && !g_smart_injecting) {
        g_smart_injecting = true;
        std::thread([]() {
            push_log("Smart Inject: starting...", "INFO");

            auto pid = fflags::find_roblox_pid();
            if (pid) {
                HANDLE hProc = OpenProcess(PROCESS_TERMINATE, FALSE, *pid);
                if (hProc) {
                    TerminateProcess(hProc, 0);
                    CloseHandle(hProc);
                    push_log("Smart Inject: killed Roblox (PID: " + std::to_string(*pid) + ")", "OK");
                    for (int i = 0; i < 20; i++) {
                        Sleep(500);
                        if (!fflags::find_roblox_pid()) break;
                    }
                }
            }

            auto folder = fflags::find_roblox_version_folder();
            if (!folder) {
                push_log("Smart Inject: Roblox not found", "ERROR");
                g_smart_injecting = false;
                return;
            }

            auto exe = *folder / "RobloxPlayerBeta.exe";
            ShellExecuteW(nullptr, L"open", exe.wstring().c_str(), nullptr, nullptr, SW_SHOWNORMAL);
            push_log("Smart Inject: launched Roblox", "OK");

            for (int i = 0; i < 30; i++) {
                Sleep(1000);
                if (g_roblox_connected && g_offsets_loaded) break;
            }

            if (!g_roblox_connected) {
                push_log("Smart Inject: timed out waiting for Roblox", "ERROR");
                g_smart_injecting = false;
                return;
            }
            if (!g_offsets_loaded) {
                push_log("Smart Inject: update Roblox (no offsets available)", "ERROR");
                g_smart_injecting = false;
                return;
            }

            if (g_flags.empty()) {
                push_log("Smart Inject: no flags loaded", "WARN");
                g_smart_injecting = false;
                return;
            }

            push_log("Smart Inject: injecting " + std::to_string(g_flags.size()) + " flags...", "INFO");
            auto result = fflags::inject_flags(g_pm, g_offsets, g_flags);
            g_last_inject_success = result.success;
            g_last_inject_failed = result.failed;
            for (auto& e : result.errors)
                push_log(e, "WARN");
            push_log("Smart Inject: " + std::to_string(result.success) + " OK, " +
                     std::to_string(result.failed) + " failed",
                     result.failed > 0 ? "WARN" : "OK");
            g_smart_injecting = false;
        }).detach();
    }
    ImGui::PopStyleColor(2);

    if (g_smart_injecting) {
        ImGui::SameLine(ImGui::GetWindowWidth() - 660);
        ImGui::TextColored(ImVec4(0.0f, 0.6f, 0.9f, 1.0f), "...");
    }

    if (g_roblox_connected)
        ImGui::TextColored(ImVec4(0.0f, 0.9f, 0.46f, 1.0f), "Connected");
    else
        ImGui::TextColored(ImVec4(1.0f, 0.14f, 0.31f, 1.0f), "Not Running");
    ImGui::Separator();

    if (g_wrong_order) {
        ImGui::PushStyleColor(ImGuiCol_ChildBg, ImVec4(0.3f, 0.1f, 0.05f, 0.9f));
        ImGui::BeginChild("##wrongorder", ImVec2(-1, 36), true);
        ImGui::TextColored(ImVec4(1.0f, 0.4f, 0.1f, 1.0f),
            "WARNING: Roblox was already open! Close Roblox, import flags, then reopen.");
        ImGui::EndChild();
        ImGui::PopStyleColor();
        ImGui::Spacing();
    }
    ImGui::Spacing();

    if (ImGui::BeginTabBar("##tabs")) {
        if (ImGui::BeginTabItem("Flags")) {
            if (g_roblox_connected) {
                ImGui::Text("Version: %s | Offsets: %d", g_roblox_version.c_str(), g_offsets_count);
            }
            ImGui::Spacing();

            if (ImGui::Button("Import JSON", ImVec2(ImGui::GetContentRegionAvail().x, 30))) {
                wchar_t filename[MAX_PATH] = {};
                OPENFILENAMEW ofn{};
                ofn.lStructSize = sizeof(ofn);
                ofn.hwndOwner = g_hwnd;
                ofn.lpstrFilter = L"JSON Files\0*.json\0All Files\0*.*\0";
                ofn.lpstrFile = filename;
                ofn.nMaxFile = MAX_PATH;
                ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST;

                if (GetOpenFileNameW(&ofn)) {
                    std::ifstream f(filename);
                    if (f.is_open()) {
                        try {
                            nlohmann::json j;
                            f >> j;
                            int count = 0;
                            if (j.is_object()) {
                                for (auto& [k, v] : j.items()) {
                                    g_flags[k] = v.is_string() ? v.get<std::string>() : v.dump();
                                    count++;
                                }
                            } else if (j.is_array()) {
                                for (auto& item : j) {
                                    if (!item.is_object()) continue;
                                    std::string name, value;
                                    if (item.contains("name") && item.contains("value")) {
                                        name = item["name"].get<std::string>();
                                        value = item["value"].get<std::string>();
                                    } else if (item.contains("Key") && item.contains("Value")) {
                                        name = item["Key"].get<std::string>();
                                        value = item["Value"].get<std::string>();
                                    }
                                    if (!name.empty()) {
                                        g_flags[name] = value;
                                        count++;
                                    }
                                }
                            }
                            if (count > 0) {
                                fflags::save_flags(g_flags);
                                push_log("Imported " + std::to_string(count) + " flags", "OK");
                            } else {
                                push_log("No valid flags found in JSON", "WARN");
                            }
                        } catch (const std::exception& e) {
                            push_log(std::string("Parse error: ") + e.what(), "ERROR");
                        }
                    }
                }
            }

            if (ImGui::Button("Clear All", ImVec2(ImGui::GetContentRegionAvail().x, 30))) {
                g_flags.clear();
                fflags::save_flags(g_flags);
                push_log("All flags cleared", "OK");
            }

            ImGui::Spacing();
            ImGui::Separator();
            ImGui::Spacing();

            ImGui::Text("Flags (%d):", (int)g_flags.size());
            ImGui::Spacing();

            ImGui::BeginChild("##flaglist", ImVec2(-1, -1), true, ImGuiWindowFlags_AlwaysVerticalScrollbar);

            auto it = g_flags.begin();
            while (it != g_flags.end()) {
                bool should_remove = false;
                ImGui::PushID(it->first.c_str());
                ImGui::TextColored(ImVec4(1.0f, 0.55f, 0.0f, 1.0f), "%s", it->first.c_str());
                ImGui::SameLine(350);
                ImGui::Text("%s", it->second.c_str());
                ImGui::SameLine();
                if (ImGui::SmallButton("X")) should_remove = true;
                ImGui::PopID();
                if (should_remove) it = g_flags.erase(it);
                else ++it;
            }

            ImGui::EndChild();
            ImGui::EndTabItem();
        }

        if (ImGui::BeginTabItem("Settings")) {
            bool reapply = g_reapply_enabled;
            if (ImGui::Checkbox("Auto-Reapply (check every 2s)", &reapply)) {
                g_reapply_enabled = reapply;
                if (reapply && !g_reapply_running) {
                    g_reapply_running = true;
                    g_reapply_thread = std::thread(reapply_thread_fn);
                    g_reapply_thread.detach();
                    push_log("Reapply started (2s interval)", "OK");
                } else if (!reapply && g_reapply_running) {
                    g_reapply_running = false;
                    push_log("Reapply stopped", "INFO");
                }
            }
            ImGui::SameLine();
            if (g_reapply_running)
                ImGui::TextColored(ImVec4(0.0f, 0.9f, 0.46f, 1.0f), "ON");
            else
                ImGui::TextColored(ImVec4(1.0f, 0.14f, 0.31f, 1.0f), "OFF");

            ImGui::Spacing();
            ImGui::TextWrapped("When enabled, checks every 2 seconds if any flags were reset by Roblox and re-injects only the changed ones.");

            ImGui::Spacing();
            ImGui::Separator();
            ImGui::Spacing();
            ImGui::Text("Last inject: %d success, %d failed", g_last_inject_success, g_last_inject_failed);
            ImGui::EndTabItem();
        }

        if (ImGui::BeginTabItem("Log")) {
            if (ImGui::Button("Clear Log")) {
                std::lock_guard<std::mutex> lock(g_log_mutex);
                g_log_buffer.clear();
            }
            ImGui::Spacing();

            ImGui::BeginChild("##log", ImVec2(-1, -1), true, ImGuiWindowFlags_AlwaysVerticalScrollbar);

            {
                std::lock_guard<std::mutex> lock(g_log_mutex);
                for (auto& line : g_log_buffer) {
                    if (line.find("[OK]") != std::string::npos)
                        ImGui::TextColored(ImVec4(0.0f, 0.9f, 0.46f, 1.0f), "%s", line.c_str());
                    else if (line.find("[ERROR]") != std::string::npos)
                        ImGui::TextColored(ImVec4(1.0f, 0.14f, 0.31f, 1.0f), "%s", line.c_str());
                    else if (line.find("[WARN]") != std::string::npos)
                        ImGui::TextColored(ImVec4(1.0f, 0.8f, 0.0f, 1.0f), "%s", line.c_str());
                    else
                        ImGui::Text("%s", line.c_str());
                }
            }

            if (ImGui::GetScrollY() >= ImGui::GetScrollMaxY())
                ImGui::SetScrollHereY(1.0f);

            ImGui::EndChild();
            ImGui::EndTabItem();
        }

        ImGui::EndTabBar();
    }

    ImGui::End();
    ImGui::PopStyleColor(2);
    ImGui::PopStyleVar();
}

int WINAPI WinMain(HINSTANCE hInstance, HINSTANCE, LPSTR, int) {
    HANDLE mutex = CreateMutexW(nullptr, FALSE, fflags::MUTEX_NAME);
    if (GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND existing = FindWindowW(nullptr, L"FflagsLite");
        if (existing) {
            ShowWindow(existing, SW_RESTORE);
            SetForegroundWindow(existing);
        }
        return 0;
    }

    WNDCLASSEXW wc{};
    wc.cbSize = sizeof(wc);
    wc.style = CS_HREDRAW | CS_VREDRAW;
    wc.lpfnWndProc = WndProc;
    wc.hInstance = hInstance;
    wc.hCursor = LoadCursor(nullptr, IDC_ARROW);
    wc.lpszClassName = L"FflagsLiteClass";
    RegisterClassExW(&wc);

    check_version();
    if (g_outdated) {
        std::wstring msg = L"FflagsLite is outdated!\n\nYour version: " +
            std::wstring(fflags::VERSION, fflags::VERSION + strlen(fflags::VERSION)) +
            L"\nLatest version: " +
            std::wstring(g_latest_version.begin(), g_latest_version.end()) +
            L"\n\nPlease download the latest version to continue.";
        MessageBoxW(nullptr, msg.c_str(), L"FflagsLite - Update Required", MB_OK | MB_ICONWARNING);
        UnregisterClassW(wc.lpszClassName, hInstance);
        ReleaseMutex(mutex);
        CloseHandle(mutex);
        return 0;
    }

    RECT work_area;
    SystemParametersInfoW(SPI_GETWORKAREA, 0, &work_area, 0);
    int w = 800, h = 500;
    int x = (work_area.right - work_area.left - w) / 2 + work_area.left;
    int y = (work_area.bottom - work_area.top - h) / 2 + work_area.top;

    HWND hWnd = CreateWindowExW(
        WS_EX_LAYERED, wc.lpszClassName, L"FflagsLite",
        WS_POPUP, x, y, w, h, nullptr, nullptr, hInstance, nullptr);
    g_hwnd = hWnd;

    SetLayeredWindowAttributes(hWnd, 0, 255, LWA_ALPHA);

    if (!create_device_d3d(hWnd)) {
        cleanup_d3d();
        UnregisterClassW(wc.lpszClassName, hInstance);
        ReleaseMutex(mutex);
        CloseHandle(mutex);
        return 1;
    }

    ShowWindow(hWnd, SW_SHOWDEFAULT);
    UpdateWindow(hWnd);

    IMGUI_CHECKVERSION();
    ImGui::CreateContext();
    ImGuiIO& io = ImGui::GetIO();
    io.ConfigFlags |= ImGuiConfigFlags_NavEnableKeyboard;

    ImGui::StyleColorsDark();
    ImGuiStyle& style = ImGui::GetStyle();
    style.WindowRounding = 8.0f;
    style.FrameRounding = 4.0f;
    style.GrabRounding = 4.0f;
    style.TabRounding = 4.0f;
    style.WindowPadding = ImVec2(12, 12);
    style.FramePadding = ImVec2(8, 4);
    style.ItemSpacing = ImVec2(8, 6);

    ImVec4* colors = style.Colors;
    colors[ImGuiCol_WindowBg]         = ImVec4(0.024f, 0.024f, 0.035f, 1.0f);
    colors[ImGuiCol_ChildBg]          = ImVec4(0.035f, 0.039f, 0.055f, 1.0f);
    colors[ImGuiCol_PopupBg]          = ImVec4(0.051f, 0.055f, 0.078f, 1.0f);
    colors[ImGuiCol_Border]           = ImVec4(0.11f, 0.122f, 0.18f, 1.0f);
    colors[ImGuiCol_FrameBg]          = ImVec4(0.051f, 0.055f, 0.078f, 1.0f);
    colors[ImGuiCol_FrameBgHovered]   = ImVec4(0.067f, 0.071f, 0.102f, 1.0f);
    colors[ImGuiCol_FrameBgActive]    = ImVec4(0.082f, 0.086f, 0.122f, 1.0f);
    colors[ImGuiCol_TitleBg]          = ImVec4(0.051f, 0.055f, 0.078f, 1.0f);
    colors[ImGuiCol_TitleBgActive]    = ImVec4(0.051f, 0.055f, 0.078f, 1.0f);
    colors[ImGuiCol_Tab]              = ImVec4(0.051f, 0.055f, 0.078f, 1.0f);
    colors[ImGuiCol_TabHovered]       = ImVec4(0.082f, 0.086f, 0.122f, 1.0f);
    colors[ImGuiCol_TabActive]        = ImVec4(1.0f, 0.55f, 0.0f, 0.3f);
    colors[ImGuiCol_Button]           = ImVec4(1.0f, 0.55f, 0.0f, 0.8f);
    colors[ImGuiCol_ButtonHovered]    = ImVec4(1.0f, 0.65f, 0.2f, 1.0f);
    colors[ImGuiCol_ButtonActive]     = ImVec4(0.9f, 0.5f, 0.0f, 1.0f);
    colors[ImGuiCol_CheckMark]        = ImVec4(1.0f, 0.55f, 0.0f, 1.0f);
    colors[ImGuiCol_SliderGrab]       = ImVec4(1.0f, 0.55f, 0.0f, 0.8f);
    colors[ImGuiCol_SliderGrabActive] = ImVec4(1.0f, 0.65f, 0.2f, 1.0f);
    colors[ImGuiCol_Header]           = ImVec4(1.0f, 0.55f, 0.0f, 0.3f);
    colors[ImGuiCol_HeaderHovered]    = ImVec4(1.0f, 0.55f, 0.0f, 0.5f);
    colors[ImGuiCol_HeaderActive]     = ImVec4(1.0f, 0.55f, 0.0f, 0.6f);
    colors[ImGuiCol_Separator]        = ImVec4(0.11f, 0.122f, 0.18f, 1.0f);
    colors[ImGuiCol_Text]             = ImVec4(0.894f, 0.898f, 0.941f, 1.0f);
    colors[ImGuiCol_TextDisabled]     = ImVec4(0.596f, 0.596f, 0.686f, 1.0f);

    ImGui_ImplWin32_Init(hWnd);
    ImGui_ImplDX11_Init(g_pd3d_device, g_pd3d_context);

    g_flags = fflags::load_flags();
    push_log(std::string(fflags::APP_NAME) + " v" + fflags::VERSION + " - by " + fflags::AUTHOR, "OK");
    push_log("Loaded " + std::to_string(g_flags.size()) + " saved flags", "INFO");

    if (fflags::find_roblox_pid()) {
        g_wrong_order = true;
        push_log("Roblox is already running! Correct order: Injector > Import > Roblox", "WARN");
    }

    std::thread monitor(monitor_thread);
    monitor.detach();

    g_reapply_running = true;
    g_reapply_thread = std::thread(reapply_thread_fn);
    g_reapply_thread.detach();
    push_log("Auto-Reapply enabled (2s interval)", "OK");

    MSG msg{};
    while (g_running) {
        while (PeekMessageW(&msg, nullptr, 0U, 0U, PM_REMOVE)) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
            if (msg.message == WM_QUIT)
                g_running = false;
        }
        if (!g_running) break;

        bool minimized = IsIconic(g_hwnd);
        if (minimized) {
            Sleep(500);
            continue;
        }

        ImGui_ImplDX11_NewFrame();
        ImGui_ImplWin32_NewFrame();
        ImGui::NewFrame();

        render_ui();

        ImGui::Render();
        const float clear_color[4] = {0.024f, 0.024f, 0.035f, 1.0f};
        g_pd3d_context->OMSetRenderTargets(1, &g_rtv, nullptr);
        g_pd3d_context->ClearRenderTargetView(g_rtv, clear_color);
        ImGui_ImplDX11_RenderDrawData(ImGui::GetDrawData());

        g_swap_chain->Present(1, 0);
        Sleep(50);
    }

    g_reapply_running = false;
    ImGui_ImplDX11_Shutdown();
    ImGui_ImplWin32_Shutdown();
    ImGui::DestroyContext();
    cleanup_d3d();
    DestroyWindow(hWnd);
    UnregisterClassW(wc.lpszClassName, hInstance);
    ReleaseMutex(mutex);
    CloseHandle(mutex);
    return 0;
}
