# Coord-JC 插件

**coordinated-joint collaboration** 让一个 DSH 普通会话中的多个模型共同处理消息。例如，让当前模型排查报错，让视觉模型读截图，再临时请另一个模型检查修复方案。成员、视觉路由和工作记录按会话保存。

[下载正式安装包](https://github.com/Prime-Y01/Coord-JC/releases/latest/download/coord-jc.tgz) · [版本记录](https://github.com/Prime-Y01/Coord-JC/releases) · [Prime Studio](https://prime-y01.github.io/prime-studio/) · [反馈问题](https://github.com/Prime-Y01/Coord-JC/issues)

## 安装

**兼容版本为 DeepSeek Harness `0.4.0-rc.1`。** 在 DSH 中先配置至少一个可调用的模型。跨会话问答还需要主会话能够使用协调板的 `coord_post` 工具。[协调板项目](https://github.com/Prime-Y01/coord-bus)

### 用发布包安装（包括没有 Git 的机器）

1. 从上方下载 `coord-jc.tgz`，保留 `.tgz` 格式。若要确认文件完整性，可用 PowerShell 执行 `Get-FileHash -Algorithm SHA256 .\coord-jc.tgz`，与同一版本 Release 公布的摘要核对。
2. 在**运行 DSH Host 的机器**上打开「插件 → 添加插件」，填写下载文件的完整路径，例如 `C:\Downloads\coord-jc.tgz`。完成安装并启用 **Coord-JC 插件**。插件管理器显示的内部包名为 `@local/joint-work`，沿用早期「联合协作」的包标识。
3. 打开普通会话，确认输入框旁有「协作模型」，会话上方有「协作空间」。后续用 TGZ 更新时，下载新版本，在插件管理器中安装该版本的文件。

### 用源码目录安装

从 Releases 选择对应版本的 **Source code (zip)**，完整解压到长期保留的目录。也可以用 Git 获取源码。在「插件 → 添加插件」输入**同时包含 `package.json` 和 `cordis.patch.yml` 的目录**的绝对路径。使用源码目录不需要另外安装 npm 依赖或执行构建。

### 通过 DSH「发现」更新

让运行 DSH Host 的机器可以执行 `git --version`。在插件「发现」的自定义索引来源中添加下面的地址，刷新后安装 Coord-JC。以后通过同一个索引安装新版本。

```text
https://raw.githubusercontent.com/Prime-Y01/Coord-JC/main/index.json
```

## 在普通对话框使用

- **选工作成员。** 点击「协作模型」，勾选「当前对话模型也参与」并选择助手，或者取消勾选，仅由选中的其他模型工作。可分别填写编码、检查方案等职责，点「完成」后在原来的输入框发送消息。
- **发截图。** 在「默认看图型号」中选一个支持图片的型号，可以独立于常驻成员设置。支持图片的工作模型直接读图，纯文本成员读取视觉成员回传的观察。贴图后核对接收图片的型号与服务商，再发送。
- **中途加人。** 工作期间打开「协作模型 → 选择模型加入进行中的任务」，给新成员写分工、点「加入当前任务」。如果只是补充或更正上一条，直接用普通输入框按 DSH 的排队或立即补充方式发送。
- **查结果。** 在「协作空间」按任务或成员查看等待对象、问答、工具结果、文件变动、错误和输入/输出 Token。可单独停止成员，或让成员通过协调板联系其他会话。

## 安不上，或者安装后没入口

| 现象 | 处理方法 |
| --- | --- |
| `Git is unavailable on Host` | 可直接用上面的 TGZ 方式。需要「发现」更新时，在 Host 安装 Git（Windows 可用 Git for Windows），重启 DSH 后再刷新索引。 |
| 下载得到 HTML、网页或损坏的压缩文件 | 打开对应版本的 Release，从 **Assets** 下载 `coord-jc.tgz`，重新核对摘要。GitHub 自动生成的源码 ZIP 应按源码目录安装步骤处理。 |
| DSH 报文件不存在、找不到清单 | 把文件放在 Host 可访问的位置。使用 TGZ 时填文件完整路径。使用源码 ZIP 时先解压，选择含清单的内层目录。 |
| 提示 DSH 版本不兼容 | 核对「关于」中的完整版本号，包括 `rc.1`。安装与当前 DSH 匹配的 Release，或切换到已声明支持的 DSH 版本。 |
| 找到了包却没看到按钮 | 在当前 profile 的插件管理中确认包和插件条目都已启用，查看状态、错误与重启提示，再回到普通主会话。若使用浏览器，可先刷新页面。如果条目显示加载失败，请保留第一条报错。 |
| 已安装旧包，安装器提示已存在 | 先核对已安装的 `@local/joint-work` 版本和来源。对本地目录安装，更新目录后重新启用对应条目。若要切换安装来源，先备份所需记录，通过插件管理器移除旧来源，再添加新包。 |
| 名单里没有所需的模型或视觉型号 | 检查 DSH 模型设置与具体服务商的接口配置。视觉候选按该路由声明的图片输入能力筛选。同名模型在不同接口上可能有不同能力。 |

仍遇到问题时，请附上 DSH 完整版本、操作系统、插件版本、安装方式、错误原文和复现步骤。提交前遮住个人路径、聊天内容与凭据。[提交 Issue](https://github.com/Prime-Y01/Coord-JC/issues)

## 费用与数据

Coord-JC 使用 DSH 中已配置的服务商。任务文本、必要上下文和分工会进入相关成员的请求，原图会交给发送前显示的视觉接收方。模型可能多次调用，具体费用以对应服务商的账单为准。工作记录只统计接口报告的用量，缺失值显示「未提供」。

会话的协作配置、任务和可见工作记录保存在当前 DSH profile 的 `data/joint-work/` 下。DSH 同时管理自身会话日志和图片附件。请在分享记录前确认其中的截图、文件内容和工具输出可以公开。

## 开发

使用 Node.js 22.14 或更高版本。在仓库根目录执行 `npm test` 运行离线回归测试，执行 `npm pack --ignore-scripts` 检查或生成可安装的 TGZ。DSH 的 Host 与 Client 模块由运行中的 Harness 提供。

项目按 MIT 许可证开放源码。[LICENSE](LICENSE)
