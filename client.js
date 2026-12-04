// 浏览器半边：左侧栏一个「发布流水线」入口，点开在主区域打开 lib/panel.html（iframe）。
// 面板自己请求 /publish-pipeline/api/*，与 agent 在会话里跑 CLI 共用同一套脚本。
//
// DSH 的客户端契约（0.2.2）：
//   root 作用域的 sidebar.panellist list 注册图标组件，提供 id / order / label；
//   同一个 id 寻址 root 作用域 main keyed slot 的面板组件。
//
// 这里刻意包一层 try/catch 并在失败时打日志：client 半边出错时不会有人告诉你，
// 只会表现为“左侧没有图标”。
window.__ModuleLoader__.load({
  id: 'dsh-publish-pipeline',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PANEL = 'publish-pipeline'
    const LABEL = '发布流水线'
    const URL = '/publish-pipeline/'

    function Icon(props) {
      const size = (props && props.size) || 20
      return h('svg', {
        width: size, height: size, viewBox: '0 0 24 24', fill: 'none',
        stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'square', strokeLinejoin: 'miter',
        'aria-hidden': true, style: { display: 'block' },
      },
        h('rect', { x: 3, y: 4, width: 8, height: 11 }),
        h('line', { x1: 5, y1: 7.2, x2: 9, y2: 7.2 }),
        h('line', { x1: 5, y1: 10, x2: 9, y2: 10 }),
        h('rect', { x: 13.5, y: 4, width: 7.5, height: 7.5, fill: 'currentColor', stroke: 'none', opacity: 0.85 }),
        h('path', { d: 'M13.5 15.5h7.5' }),
        h('path', { d: 'M17 13.2 19.6 15.5 17 17.8' }),
      )
    }

    function Panel() {
      return h('iframe', {
        src: URL,
        title: LABEL,
        style: { width: '100%', height: '100%', border: 0, display: 'block', background: '#fdfbf7' },
      })
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        try {
          ctx.slots.inject('sidebar.panellist', () =>
            ctx.slots.register({ name: 'sidebar.panellist', id: PANEL, order: 8, label: () => LABEL }, Icon))
          ctx.slots.inject('main', () =>
            ctx.slots.register({ name: 'main', key: PANEL }, Panel))
        } catch (error) {
          try { console.error('[publish-pipeline] client apply failed:', error) } catch { /* 无控制台 */ }
          throw error
        }
      },
    }
  },
})
