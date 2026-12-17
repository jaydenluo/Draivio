# 软件设置与生成图片目录

用户授权：账户与设置增加软件设置弹窗，可修改图片保存目录，默认使用现有目录。
基线 8455b70；当前工作区含大量已授权旧改动，仅增量修改本项，不提交推送。
本项没有指定 Vibe Plan 云任务 ID，维护本地计划并运行 vibeplan check。

设计：复用 AnchoredWindow（Portal + 标题拖动 + 右上角关闭），入口在账号面板充值项下方，无需登录。桌面配置保存在应用数据目录；选择目录通过系统文件夹选择器，验证可写后原子持久化。新图写入当前目录，旧图片不搬迁，通过历史目录索引保持可见；收藏/移除/读取定位原目录。恢复默认不会删除图片。浏览器保留 IndexedDB，弹窗说明并显示禁用的目录选择按钮，不伪造路径设置。

- [x] 写 UI / native 测试并验证失败。
- [x] 实现桌面设置持久化、选择/恢复目录、历史作品读写。
- [x] 实现软件设置入口和可拖动弹窗，错误/取消/加载状态。
- [x] 定向测试、桌面构建、native 测试、Vibe Plan 检查、独立审查；更新结果与边界。

## 实现结果与文件

- `src/components/SoftwareSettings.tsx` / `.test.tsx` / `softwareSettings.css`：软件设置窗口、桌面路径显示、选择与恢复按钮、即时保存、取消/错误处理、浏览器说明。
- `src/components/TopBar.tsx`：账户与设置中充值项下方增加同样样式的软件设置入口，无登录要求。
- `src-tauri/src/result_library_settings.rs`：系统目录选择器、可写性验证、原子持久化到应用数据目录 `image-library-settings.json`，历史目录与恢复默认；默认位置仍是应用数据目录下的 `generated-images`。
- `src-tauri/src/result_library.rs`：新图保存到当前目录，已有图片的更新/加载/显示位置按原目录解析；作品库汇总历史目录并按 ID 去重。
- `src-tauri/src/lib.rs`：注册三个设置原生命令。

## 验证证据

- 初始 UI 测试 4 项因入口尚不存在而失败；接入后通过。native 先验证缺失目录解析函数编译失败，再实现；规范化默认目录测试先失败再修复。
- `npx vitest run src/components/SoftwareSettings.test.tsx src/components/TopBarWindows.test.tsx src/components/ButtonAudit.test.tsx src/account/AccountIntegration.test.tsx src/creation/resultArchive.test.ts src/creation/ResultDelivery.test.tsx src/ui/useDraggableDialog.test.tsx`：7 文件 38 项通过，退出码 0。
- `cargo test --manifest-path src-tauri/Cargo.toml result_library --lib`：目录持久化/重启/恢复默认、无效路径保留设置、真实图片原字节保存、切换后旧图可见/收藏更新、跨目录重复图片移除及不完整/冲突副本保护：11 项通过，退出码 0。
- `npm run build:desktop`：退出码 0；仅已有分包/混合导入提示。
- `vibeplan check`：退出码 0。
- `git diff --check` 与两个修改 Rust 模块的 rustfmt 检查：退出码 0。
- 独立审查发现重复 ID 只移除一份会使历史副本重新出现，已修复：验证所有可访问目录内的同 ID 副本一致后，一起移入各自 trash；移动失败尝试回滚，原图不永久删除。冲突/缺失副本验证失败时不执行移除。审查复核确认修复。
- 真实浏览器独立 tab 29（未刷新用户 tab 26）验证入口、浏览器能力说明、标题拖动移动、右上关闭及焦点返回，截图 `docs/verification/2026-11-19-software-settings.png`。

## 边界

- 没有更改当前用户真实图片目录设置；磁盘读写测试只使用临时目录。
- 旧图片不搬迁，仍依赖旧目录可访问（例如外接盘重新连接后可读取）。不扫描未选择过的任意磁盘目录。
- 网页版保留 IndexedDB，不支持磁盘路径设置，选择按钮禁用并明确说明。没有新增浏览器目录授权流程。
- 新增原生命令需要重新启动桌面开发程序或更新桌面构建；本轮未启动实际桌面 GUI/操作系统文件夹选择器，已验证 native 编译与临时文件读写。未打包发布安装包。
- 未新建云任务、未提交或推送；当前交付可供用户试用。
