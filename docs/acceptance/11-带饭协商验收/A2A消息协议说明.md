# 11 号 · 带饭协商 A2A 消息协议说明

> 所有数据均为虚拟数据（人物编号 D00/D01/D02、订单号、时间与金额都是测试值）。
> 总工程以 `app/square.js` 的事件为准。服务端将邀请按席位投递，收件端校验消息后再进入匹配和协商。导出复用同一套消息结构。
> 实现文件：`app/protocol11.js`（纯函数，浏览器挂 `window.Protocol11`，Node 用 `require`）。用例：`tests/protocol11.test.cjs`。脱敏示例：`A2A协商示例-脱敏.json`（由测试按当前实现重新生成）。

## 附近邀请的收发

- 发单端通过 `POST /api/square` 提交 `op=publish`、任务卡、授权和 `urgency`（`normal` 或 `urgent`）。房间内的在线候选人先经过授权、屏蔽、频率、接单类型、时间与积分条件筛选。第 15 题排序只决定邀请顺序，不能替本人确认。
- 每轮只为入选者写入最多三条独立的 `INVITE`。收件端轮询 `op=list`，只从自己的订单视图读取 `inbox11`。`validInvite(m,o,me)` 按版本、消息类型、角色、双方编号、任务、当前轮次和约定字段校验。虚拟同学用独立的 A 编号，`virtual=true`，显示为模拟互助。
- 真人收到附近邀请后用 `joinTalk` 携带本人的 `inviteId` 回应，公开找单继续使用 `seekTalk`。服务端校验当前邀请和本人规则。同轮多人可以分别协商，收件人仅能看到本人的往来消息。在对方回应前，发单人使用 `skipInvite` 和对应的 `peer`、`inviteId` 单独结束这一份邀请。回应后使用 `talkVote` 的 `next` 和对应协商编号结束这一场对话。同轮其他人的方案、表态和原单担保保持不变。发单人用协商编号 `key` 选择方案。双方 `talkVote` 确认同一版后写入唯一的 `AGREED`，其他协商同时关闭。
- 全拒或 60 秒无人接时，普通单转 `PUBLIC`，急单继续分轮。真人候选用尽时，开启模拟的总工程会按剩余轮次询问 V 编号的虚拟接单人，标有 `virtual=true`。发单人须单独确认方案。模拟送达后由发单人签收，托管积分按最终费用放给虚拟接单人，双方互评后公开星级和评语。急单暂无候选记 `WAIT`，三轮无人接或候选等待期结束记 `UNMATCHED`。主人可通过 `makePublic` 转广场，沿用原任务号和担保。仅发单端可见 `ROUND` 的名单和概括理由。

## 1. 导出函数

| 函数 | 签名 | 说明 |
|---|---|---|
| `messages` | `messages(order: {id, owner, helper, events[]}) → Message[]` | 把一张主链订单的事件逐条转成 A2A 消息，顺序与 `events` 一致 |
| `validate` | `validate(list: unknown) → {ok: boolean, errors: string[]}` | 校验消息数组结构，每个问题一条中文说明（含序号与 msgId）；重复 `msgId` 必报错 |
| `redact` | `redact(list: Message[]) → Message[]` | 返回深拷贝的脱敏结果，不改动输入 |
| `example` | `example() → Message[]` | 发起人、接单人、婉拒的第三方候选三方的脱敏示例，字段全部为虚拟数据 |
| `amountDiff` | `amountDiff(base: int, next: int) → {delta: int, direction: 'topup' \| 'refund' \| 'none'}` | 11-B 差额纯逻辑：新金额高需补扣、低需退差、相等不变；非整数或负数抛错 |

## 2. 消息字段

| 字段 | 类型 | 必填 | 含义 |
|---|---|---|---|
| `version` | `'1.0'` | 是 | 协议版本，取自事件的 `version`，当前恒为 `'1.0'` |
| `msgId` | string | 是 | 消息唯一键，取事件的 `id`，形如 `taskId-序号`；也是幂等键 |
| `taskId` | string | 是 | 订单编号，取订单 `id`（如 `SQ-m5kijr40-7`） |
| `type` | 大写事件名 | 是 | 事件类型，见第 4 节 |
| `role` | `'owner' \| 'helper' \| 'candidate' \| 'system'` | 是 | `from` 相对订单的角色，见第 3 节 |
| `from` | string | 是 | 发送方。发起人的授权通道写作 `owner:<编号>`，其余为参与者编号 |
| `to` | string | 是 | 接收方。`square` 表示发到广场，`owner:<编号>` 表示发给发起人自己的提示 |
| `at` | ISO 8601 UTC | 是 | 事件发生时间，取自事件的 `at`，如 `2025-01-06T04:00:00.000Z` |
| `rev` | 非负整数 | 是 | 该事件发生时的订单版本，按事件序号推算：第 1 条为 0，之后每条 +1 |
| `payload` | object | 是 | 事件附带的数据，无数据时为 `{}` |

事件里的 `label` 是界面文案，不进入协议；消息里不会出现席位凭证、信用分、评价星数与评语（见第 6 节）。

## 3. 角色

| role | 判定 | 示例 |
|---|---|---|
| `owner` | `from` 等于订单 `owner`，或带 `owner:` 前缀 | `AUTHORIZE`、`PUBLISH`、`COUNTER`、`AGREED`、发起人的 `DECLINE` |
| `helper` | `from` 等于订单当前的 `helper` | `OFFER`、`ARRIVED`、接单人的 `RATED` |
| `candidate` | 其他参与过协商的参与者（被邀请、报价、婉拒的第三方） | 第三方的 `DECLINE` |
| `system` | `square` 或空串 | —— |

角色按订单最终状态判定：报价被接受的人成为 `helper`，其早先的 `OFFER` 也标为 `helper`；报价后被发起人婉拒的第三方仍为 `candidate`。

## 4. 订单与事件 ID 规则

- 订单 `id` 由主链生成：`SQ-<发布时刻 36 进制>-<序号>`。
- 事件 `id` = `订单id-事件序号`，序号从 1 起在同一订单内递增，因此 `msgId` 在订单内唯一、跨订单不冲突。
- `validate` 要求 `msgId` 以 `taskId + '-'` 开头，且同一数组内不得重复。

## 5. 时间与版本号

- 时间统一为 UTC ISO 8601 字符串（`YYYY-MM-DDTHH:mm:ss.sssZ`），`validate` 拒绝其他写法。
- `rev` 按事件序号线性递增：第 1 条（`AUTHORIZE`）为 0，`PUBLISH` 为 1，以此类推。主链一次操作可能产生多条事件（如发布自动委托会产生 `ASK`/`ELIGIBLE`/`SCREEN`），本协议仍按事件逐条 +1，**与 `square.js` 订单的 `rev`（每次操作 +1）不是同一个计数**，接入时请勿把两者混用。

## 6. 消息类型约定

| 类型 | 方向 | payload | 说明 |
|---|---|---|---|
| `AUTHORIZE` | `owner:<编号>` → 发起人 | 完整约定 + `timeMode` | 发起人已确认交接地点、见面与积分授权，冻结 `fee` 积分 |
| `PUBLISH` | 发起人 → `square` | 完整约定 | 已发布到请求广场 |
| `INVITE` | 发起人 → 候选 | 完整约定 + `virtual`，附近邀请另有 `urgency`、`round` | 只发给当轮候选人 |
| `OFFER` | 候选/接单人 → 发起人 | 完整约定 | 报价或改约后的新报价 |
| `SUGGEST` | 发起人 → `owner:<编号>` | `base, offer, fee, place, time, forOffer` | 发起方给出的中间价提示，`forOffer` 指向对应 `OFFER` 的 `msgId` |
| `COUNTER` | 发起人 → 接单人 | 完整约定 | 发起人还价（改约） |
| `AGREED` | 发起人 → 接单人 | 最终约定 | 双方确认时间、交接点与积分 |
| `DECLINE` | 候选 → 发起人，或发起人 → 接单人 | `{}` | 拒绝：第三方婉拒，或发起人未确认本次约定 |
| `ARRIVED` / `RECEIVED` | 接单人 → 发起人 / 发起人 → 接单人 | `{}` | 到达交接点 / 签收放款 |
| `CANCEL` | 发起人 → 对方或 `square` | `{}` | 委托结束并退回积分 |
| `RATED` | 互评双方 | 脱敏后仅剩 `target` 与 `at` | 星数与评语已被 `redact` 移除 |
| `ASK` / `ELIGIBLE` / `PASS` / `SCREEN` / `ROUND` | 自动委托的预筛过程 | 见 `square.js` | 仅自动委托产生 |

**改约**：`OFFER` → `COUNTER` → `OFFER` → `AGREED` 构成一次完整改约链；每条消息的 `payload` 都是当时的完整约定（`canteen, food, place, dorm, time, fee, kind`），接收方无需回溯历史即可核对。主链自 12-1 起要求改约、确认时重新明确同意（`agree`），协议本身不携带该标志。

**重复请求（幂等键）**：`msgId` 是幂等键。接收方应以 `msgId` 去重：同一 `msgId` 只处理一次；`validate` 对重复的 `msgId` 报错，调用方应先去重再校验。

**错误消息**：协议不定义独立的错误类型；主链拒绝操作时不产生事件，而是抛出中文原因（如「请先确认地点、见面和积分授权」）。若调用方需要把失败带入消息流，应使用 `{error: '<原因>', forMsg: '<相关 msgId>'}` 形式的 `payload`，并保持 `type` 为触发失败的原事件名、`role` 为发起该操作的一方。

## 7. 脱敏规则（`redact`）

- 按字段名删除：`stars / star / note / notes / credit / credits / score / scores / rating / ratings / token / seat / seatId / seatKey / key`，以及名称含 `token`、`secret`、`password`、`credential`、`x-meal-seat` 的字段（不区分大小写）。
- 字符串值若**整串**是 32 位（或更长）十六进制，视为席位凭证（`x-meal-seat` 令牌），整个字段删除；若只是嵌入在文本中，则替换为 `[已脱敏]`。
- 其余协商所需字段（约定、金额、时间、参与者编号、消息 ID）全部保留。
- 校验口径：`JSON.stringify(redact(x))` 中不出现 `"stars"`、`"note"`、`"credit"`、`"score"` 键，也不出现任何 32 位十六进制串。

## 8. 脱敏 JSON 示例

以下摘自 `A2A协商示例-脱敏.json`（由 `tests/protocol11.test.cjs` 用三个测试 token 跑「发布 → 第三方婉拒 → 第三方报价 → 发起人还价 → 接单人同意 → 到达 → 签收 → 互评」后，经 `messages()` + `redact()` 生成；时钟固定为虚拟时刻，token 不写入文件）。

```json
[
  {
    "version": "1.0",
    "msgId": "SQ-m5kijr40-7-3",
    "taskId": "SQ-m5kijr40-7",
    "type": "DECLINE",
    "role": "candidate",
    "from": "D01",
    "to": "D00",
    "at": "2025-01-06T04:00:00.000Z",
    "rev": 2,
    "payload": {}
  },
  {
    "version": "1.0",
    "msgId": "SQ-m5kijr40-7-6",
    "taskId": "SQ-m5kijr40-7",
    "type": "COUNTER",
    "role": "owner",
    "from": "D00",
    "to": "D02",
    "at": "2025-01-06T04:00:00.000Z",
    "rev": 5,
    "payload": {
      "canteen": "东区食堂",
      "food": "热干面",
      "place": "3号楼东门",
      "dorm": "3号楼",
      "time": "12:30",
      "fee": 6,
      "kind": "meal"
    }
  },
  {
    "version": "1.0",
    "msgId": "SQ-m5kijr40-7-8",
    "taskId": "SQ-m5kijr40-7",
    "type": "AGREED",
    "role": "owner",
    "from": "D00",
    "to": "D02",
    "at": "2025-01-06T04:00:00.000Z",
    "rev": 7,
    "payload": {
      "canteen": "东区食堂",
      "food": "热干面",
      "place": "3号楼东门",
      "dorm": "3号楼",
      "time": "12:30",
      "fee": 6,
      "kind": "meal"
    }
  },
  {
    "version": "1.0",
    "msgId": "SQ-m5kijr40-7-11",
    "taskId": "SQ-m5kijr40-7",
    "type": "RATED",
    "role": "owner",
    "from": "D00",
    "to": "D02",
    "at": "2025-01-06T04:00:00.000Z",
    "rev": 10,
    "payload": {
      "target": "D02",
      "at": "2025-01-06T04:00:00.000Z"
    }
  }
]
```

## 9. 金额差额（11-B 纯逻辑）

`amountDiff(base, next)`：`5 → 6` 得 `{delta: 1, direction: 'topup'}`（需补扣），`5 → 4` 得 `{delta: 1, direction: 'refund'}`（需退差），`5 → 5` 得 `{delta: 0, direction: 'none'}`。`delta` 恒为非负整数；任一入参非整数或为负数时抛错。本函数只计算差额，不触碰余额。
