<img align="right" width="148" src="app/preview/campus.webp" alt="豚豚校园互助手机首页预览">

# 豚豚校园互助

一次校园互助，从提出请求到签收、结算和互评，都能按订单号回查。每位同学通过自己的豚豚协商，公开哪些信息、是否接受约定，由本人决定。

**SAIG 11–16**　·　Node.js 22.16+　·　SQLite　·　原生 JavaScript

[演示与验收](docs/acceptance/) · [架构与接口](docs/架构与接口.md) · [数据库](docs/数据库设计与维护.md) · [模型与引用](docs/来源与许可.md) · [更新记录](CHANGELOG.md)

<br clear="right">

## 快速运行

在包含 `package.json` 的项目根目录执行命令。只用 Node.js 内置模块，无需安装第三方依赖。

**本地排练**可先体验手动发单、签收和数据持久化。使用独立数据库分区，无需模型凭证。

```sh
npm run practice
```

**在线演示**先运行 `npm run setup` 配置模型，再运行 `npm start`。Windows 也可以在配置后双击根目录的 `启动.cmd`。按终端显示的地址访问，按 Ctrl+C 停止服务。

模型调用会消耗服务额度。仅使用虚构信息演示，勿公开本机凭证或管理地址。[模型接入指南](docs/Agent接入.md)

## 六题共用一个项目

下列路径接在服务地址后。三席演示可直接运行 `npm run desk`。

| 入口 | 任务 | 从这里开始 |
| --- | --- | --- |
| `/11` | 带饭协商 | [协商与消息协议](docs/acceptance/11-带饭协商验收/A2A消息协议说明.md) |
| `/12` | 授权与隐私 | [双席问答与隐私核验](docs/acceptance/12-授权与隐私验收/README.md) |
| `/13` | 担保结算 | [积分状态流转图](docs/acceptance/13-担保结算验收/状态流转图.png) |
| `/14` | 互评与信用 | [签收后双向评价](docs/acceptance/14-互评信用验收/五分钟演示.md) |
| `/15` | 需求匹配 | [十单派发与轮次统计](docs/acceptance/15-需求匹配验收/五分钟演示.md) |
| `/16` | 性格与日记 | [日记与分享隐私](docs/acceptance/16-性格与日记验收/README.md) |

第 15 题单独验收时，配置好模型后运行 `node exam15.cjs`，用终端给出的地址打开十单验收分区。日常广场订单与该分区分别统计。

## 开发与验证

| 目录 | 内容 |
| --- | --- |
| [app/](app/) | [浏览器页面](app/home.html)、[HTTP 服务](app/public.cjs)、[业务规则](app/business.cjs)与 [SQLite 存储](app/storage.cjs) |
| [docs/](docs/) | 项目文档、分题验收、部署与素材来源 |
| [scripts/](scripts/) | 本机工具、Windows 和 Unix 启动脚本 |
| [tests/](tests/) | 单元测试、联调与重启恢复测试 |

用 `npm test` 运行完整回归，用 `npm run admin` 进入本机数据管理。完整 Git 克隆可用 `node history.cjs` 查看提交记录。[全部命令](scripts/README.md) · [部署与运行](docs/运行与部署.md)
