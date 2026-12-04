/**
 * Host half of the 发布流水线 plugin.
 *
 * 这个 bundle 的能力以 skill 形式交付（skills/publish-pipeline/SKILL.md），
 * 真正的干活代码是包根的 build/render/check/doctor/new 五个 .mjs，
 * 由 agent 在会话里用 shell 直接执行。
 *
 * 本文件只做一件事：让 bundle 行能被 Loader 成功加载。
 * 这里刻意不注册任何 tool 或 service —— 没有需要常驻的能力，
 * 注册空壳反而会污染工具清单。若以后要加 UI 面板或常驻任务，在此处扩展。
 */

export function apply() {
  // no-op：能力全部来自随包分发的 skill 与 CLI 脚本。
}
