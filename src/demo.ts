import { createRecord, localDay, type RecordItem } from './model'
import { syncConnections } from './connections'
import luna from '../demo/luna.html?raw'
import sky from '../demo/sky.html?raw'

function next(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return localDay(date)
}

export function exampleRecords() {
  const now = Date.now()
  let index = 0
  function row(section: RecordItem['section'], id: string, title: string, tag: string, body: string, fields: Partial<RecordItem> = {}) {
    return createRecord(section, { id, title, tag, body, updated: now - 60_000 * ++index, ...fields })
  }
  const directory = syncConnections([], [
    row('network', 'lin', '林知夏', '朋友', '天文社第一次观测时认识的。下次带她试试旧相机，跟她借一支 200 mm 镜头。', {
      detail: '天文社 · 摄影组', marked: true,
      links: [
        { target: 'zhou', label: '同组拍摄' },
        { target: 'chen', label: '一起策展' },
        { target: 'xu', label: '器材搭档' },
        { target: 'gear', label: '借用器材' },
        { target: 'club', label: '社群推荐' },
        { target: 'chart', label: '查找星位' },
      ],
    }),
    row('network', 'zhou', '周越', '合作伙伴', '会带三脚架和快门线。拍完把样片和曝光参数发给他。', {
      detail: '天文社 · 观测组', links: [{ target: 'club', label: '活动组织' }, { target: 'chart', label: '星图分享' }],
    }),
    row('network', 'chen', '陈一宁', '同事', '她有一本关于城市屋顶的影集，约好带去下一次读书会。', {
      detail: '编辑部 · 视觉设计', links: [{ target: 'archive', label: '图片参考' }],
    }),
    row('network', 'xu', '许言', '朋友', '认识老镜头的转接环规格，借镜头时找他确认卡口。', {
      detail: '摄影协会 · 器材组', links: [{ target: 'gear', label: '借还登记' }],
    }),
    row('resources', 'gear', '器材借用处', '其他', '提前一天向值班同学登记，写明镜头卡口、焦距和归还时间。', {
      detail: '活动中心三楼 · 周三、周五开放', marked: true,
    }),
    row('resources', 'club', '城市观星小组', '社群', '群公告有开放日和集合点。出发前记得检查当天的临时通知。', {
      detail: '找知夏邀请入群 · 周日更新',
    }),
    row('resources', 'chart', 'Stellarium 星图', '工具', '输入地点和预计拍摄时间，核对月亮的方位角和高度。', {
      detail: 'https://stellarium-web.org/', marked: true,
    }),
    row('resources', 'archive', '每日天文一图', '网站', '在历史归档里按日期翻阅，找几张月亮与城市建筑同框的作品。', {
      detail: 'https://apod.nasa.gov/apod/astropix.html',
    }),
  ])
  return [
    row('tasks', 'borrow', '找知夏借一支长焦镜头', '重要', '带好相机，现场确认卡口和对焦。', { ideaId: 'clock' }),
    row('tasks', 'test', '傍晚去天台试拍', '普通', '日落前半小时到，先用手机记下机位。'),
    row('tasks', 'skyline', '查好月亮升起的方向', '普通', '打开 Stellarium，记下月亮经过钟楼的大致时间。', { marked: true }),
    row('tasks', 'print', '选三张样片寄给一宁', '普通', '附上拍摄地点和一段手记。', { date: next(2) }),
    row('ideas', 'clock', '让月亮成为钟楼的表盘', '灵感', '站得再远一点，用长焦把月亮拉近。等它刚好落进楼顶的圆窗里，按下快门。', { marked: true }),
    row('ideas', 'reflection', '试试水面上的第二个月亮', '思考', '晚风会把倒影吹散。留一张长曝光，再留一张能看清水纹的，放在一起看。'),
    row('ideas', 'pair', '同一扇窗，拍满一个月', '假设', '固定相机位置和拍摄时刻。把照片做成日历，留白的日子就写天气。'),
    row('ideas', 'blur', '怎样留住月面的纹理？', '问题', '试一组包围曝光，看看什么时候环形山的边缘最清楚。'),
    row('ideas', 'roof', '收集每一次抬头的声音', '灵感', '录下楼顶的风、远处的校钟和关门声，配在照片旁边。'),
    row('ideas', 'letters', '给照片留一句话', '思考', '只写当时为什么想拍这张。光圈和快门会记在照片里，犹豫的那几秒不会。'),
    row('projects', 'terrace', '在天台拍月亮', '进行中', '用三张照片记录同一个夜晚。先踩点，下一次带上长焦。', { progress: 60, date: next(8) }),
    row('knowledge', 'luna', '月相模拟器', 'Intelligent UI', '拖动月龄，比较不同月相的明暗分界线。', {
      ui: { html: luna, label: '' }, marked: true,
    }),
    row('knowledge', 'sky', '口袋星图', 'Intelligent UI', '切换星座，点亮一颗星查看名称和亮度。', {
      ui: { html: sky, label: '' }, marked: true,
    }),
    row('knowledge', 'keepers', '试拍记录 · 清晰的照片', '数据', '周一：8 张\n周三：14 张\n周五：11 张\n周日：18 张'),
    row('knowledge', 'tip', '构图备忘', '摘录', '等月亮经过熟悉的建筑，画面里才有了尺度。', { detail: '天台手记' }),
    ...directory,
  ]
}
