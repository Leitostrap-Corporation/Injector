cmake_minimum_required(VERSION 3.20)

project(LeitostrapNative LANGUAGES CXX)

if(NOT MSVC)
    message(FATAL_ERROR "LeitostrapNative requires MSVC x64")
endif()

if(NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
    message(FATAL_ERROR "LeitostrapNative requires a 64-bit toolchain")
endif()

# WIN32_LEAN_AND_MEAN is intentionally not defined here: the verbatim fflags
# sources define it themselves, unguarded, and a second definition warns.
set(LS_COMMON_DEFS
    NOMINMAX
    _CRT_SECURE_NO_WARNINGS
)

set(LS_COMMON_OPTS
    /W4
    /permissive-
    /EHsc
    /utf-8
    /Zc:__cplusplus
    /Zc:preprocessor
    /MP
)

# fflags/*.cpp are verbatim Downloads copies: keep their warnings visible but
# capped so a stray conversion in upstream code does not fail the build.
set(FFLAGS_SOURCES
    src/fflags/flags.cpp
    src/fflags/memory.cpp
    src/fflags/offsets.cpp
    src/fflags/persistence.cpp
    src/fflags/roblox.cpp
    src/fflags/utils.cpp
)

set(IMGUI_SOURCES
    src/third_party/imgui/imgui.cpp
    src/third_party/imgui/imgui_demo.cpp
    src/third_party/imgui/imgui_draw.cpp
    src/third_party/imgui/imgui_tables.cpp
    src/third_party/imgui/imgui_widgets.cpp
    src/third_party/imgui/backends/imgui_impl_win32.cpp
    src/third_party/imgui/backends/imgui_impl_dx11.cpp
)

# ---------------------------------------------------------------- memory.dll
add_library(memory SHARED
    src/dllmain.cpp
    ${FFLAGS_SOURCES}
)

target_compile_features(memory PRIVATE cxx_std_17)

set_target_properties(memory PROPERTIES
    OUTPUT_NAME "memory"
    PREFIX ""
    SUFFIX ".dll"
    MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
    LINK_FLAGS "/INCREMENTAL:NO"
    FOLDER "Leitostrap"
)

target_include_directories(memory PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/src"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/third_party"
)

target_compile_definitions(memory PRIVATE ${LS_COMMON_DEFS})
target_compile_options(memory PRIVATE ${LS_COMMON_OPTS})

target_link_libraries(memory PRIVATE
    ntdll
    kernel32
    psapi
    winhttp
    advapi32
    user32
    shell32
)

# Upstream fflags sources are copied verbatim: silence the conversion
# warnings MSVC attributes to them, and keep the generated shader file
# at /W3 (it is ~40k lines of machine-generated code).
set_source_files_properties(
    ${FFLAGS_SOURCES}
    src/fflags/main.cpp
    PROPERTIES COMPILE_OPTIONS "/wd4244;/wd4267"
)
set_source_files_properties(
    src/sky/sky_shader.gen.cpp
    PROPERTIES COMPILE_OPTIONS "/W3"
)

# ----------------------------------------------------------------- sky.dll
add_library(sky SHARED
    src/sky/sky_shader.gen.cpp
    src/sky/sky_api.cpp
    src/sky/amb.cpp
    src/sky/korblox.cpp
    ${FFLAGS_SOURCES}
)

target_compile_features(sky PRIVATE cxx_std_17)

set_target_properties(sky PROPERTIES
    OUTPUT_NAME "sky"
    PREFIX ""
    SUFFIX ".dll"
    MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
    LINK_FLAGS "/INCREMENTAL:NO"
    FOLDER "Leitostrap"
)

target_include_directories(sky PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/src"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/sky"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/third_party"
)

target_compile_definitions(sky PRIVATE ${LS_COMMON_DEFS})
target_compile_options(sky PRIVATE ${LS_COMMON_OPTS})

target_link_libraries(sky PRIVATE
    ntdll
    kernel32
    psapi
    winhttp
    advapi32
    user32
    shell32
    d3d11
    d3dcompiler
    dxgi
)

# -------------------------------------------------------------- driver.dll
add_library(driver SHARED
    src/driver_dll/dllmain.cpp
)

target_compile_features(driver PRIVATE cxx_std_17)

set_target_properties(driver PROPERTIES
    OUTPUT_NAME "driver"
    PREFIX ""
    SUFFIX ".dll"
    MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
    LINK_FLAGS "/INCREMENTAL:NO"
    FOLDER "Leitostrap"
)

target_include_directories(driver PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/src"
)

target_compile_definitions(driver PRIVATE ${LS_COMMON_DEFS})
target_compile_options(driver PRIVATE ${LS_COMMON_OPTS})

target_link_libraries(driver PRIVATE
    ntdll
    kernel32
    psapi
    advapi32
    user32
    shell32
)

# ------------------------------------------------------ LeitostrapInject.exe
add_executable(LeitostrapInject
    src/inject/main.cpp
)

target_compile_features(LeitostrapInject PRIVATE cxx_std_17)

set_target_properties(LeitostrapInject PROPERTIES
    OUTPUT_NAME "LeitostrapInject"
    MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
    FOLDER "Leitostrap"
)

target_compile_definitions(LeitostrapInject PRIVATE ${LS_COMMON_DEFS})
target_compile_options(LeitostrapInject PRIVATE ${LS_COMMON_OPTS})

target_link_libraries(LeitostrapInject PRIVATE
    kernel32
    advapi32
    user32
)

# ------------------------------------------------------------ fflags_gui.exe
add_executable(fflags_gui WIN32
    src/fflags/main.cpp
    ${FFLAGS_SOURCES}
    ${IMGUI_SOURCES}
)

target_compile_features(fflags_gui PRIVATE cxx_std_17)

set_target_properties(fflags_gui PROPERTIES
    OUTPUT_NAME "fflags_gui"
    MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>"
    FOLDER "Leitostrap"
)

target_include_directories(fflags_gui PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/src"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/third_party"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/third_party/imgui"
    "${CMAKE_CURRENT_SOURCE_DIR}/src/third_party/imgui/backends"
)

target_compile_definitions(fflags_gui PRIVATE ${LS_COMMON_DEFS})
target_compile_options(fflags_gui PRIVATE ${LS_COMMON_OPTS})

target_link_libraries(fflags_gui PRIVATE
    kernel32
    psapi
    winhttp
    advapi32
    user32
    shell32
    comdlg32
    d3d11
    dxgi
)

