# 项目命令

所有命令都从仓库根目录执行。Windows 双击入口放在 [windows/](windows/)，macOS 和 Linux 脚本放在 [unix/](unix/)，例如 `sh scripts/unix/离线排练.sh`。

| 命令 | 用途 |
| --- | --- |
| `npm run practice` | 启动离线排练，使用独立数据分区 |
| `npm run setup` | 配置或测试在线模型。凭证写入根目录本机文件，连通测试会产生用量 |
| `npm start` | 启动在线服务，按终端提示打开页面 |
| `npm run desk` | 打开三席同屏演示 |
| `npm run lan` | 在可信局域网进行手机联调 |
| `npm run exam15` | 第 15 题十单专场，启动前须配置模型 |
| `npm run db:init` | 初始化并检查本机在线与排练数据库 |
| `npm run admin` | 在本机查询、导出和备份数据 |
| `npm run history` | 查看 Git 历史，需要完整克隆或带有历史包的交付版 |
| `npm test` | 运行全部测试，不调用真实模型 |

## 旧版入口对照

根目录保留 `启动.cmd`、`node start.cjs --desk`、`node exam15.cjs` 和 `node history.cjs`。原本以 `00-` 开头的平台脚本已按操作系统归类，文件名去掉了编号。配置、管理和初始化工具放在本目录下，推荐使用上表的命令。

[返回首页](../README.md) · [运行与部署](../docs/运行与部署.md) · [模型说明](../docs/Agent接入.md)
