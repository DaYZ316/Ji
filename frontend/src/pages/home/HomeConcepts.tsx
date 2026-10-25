import { usePreferences } from '@/shared/lib/preferences'
import styles from './HomeConcepts.module.css'

function ConceptLabel() {
  return <figcaption className={styles.caption}>规划中 · 界面示意 · 数据仅作示例</figcaption>
}

function ProductMark() {
  const { theme } = usePreferences()
  return (
    <span className={styles.productMark}>
      <img src={`/brand/ji-logo-${theme}.svg?v=6`} width="28" height="28" alt="" />
      <span>迹 Ji</span>
    </span>
  )
}

function ExerciseRows() {
  return (
    <div className={styles.sets}>
      <div className={styles.setHeading}>
        <span>组数</span>
        <span>重量</span>
        <span>次数</span>
        <span>记录</span>
      </div>
      {['01', '02', '03'].map((set) => (
        <div className={styles.setRow} key={set}>
          <span>{set}</span>
          <strong>
            40 <small>kg</small>
          </strong>
          <strong>
            10 <small>次</small>
          </strong>
          <span className={styles.check} aria-label="示例：已记录">
            ✓
          </span>
        </div>
      ))}
    </div>
  )
}

export function OverviewConcept() {
  return (
    <figure className={styles.overview} aria-label="训练计划与记录概念界面">
      <ConceptLabel />
      <div className={styles.appWindow}>
        <div className={styles.appBar}>
          <ProductMark />
          <span>训练，让变化发生。</span>
          <span className={styles.sample}>产品构想</span>
        </div>
        <div className={styles.appLayout}>
          <aside className={styles.sidebar} aria-label="示例界面栏目">
            <p className={styles.activeItem}>
              训练概览 <span>↗</span>
            </p>
            <p>我的计划</p>
            <p>训练历史</p>
            <div className={styles.sidebarNote}>
              每一组，
              <br />
              都算数。
            </div>
          </aside>
          <div className={styles.overviewBody}>
            <div className={styles.overviewTitle}>
              <div>
                <p className={styles.eyebrow}>我的训练 / 本周</p>
                <h2>按自己的节奏，向前。</h2>
              </div>
              <span className={styles.weekRange}>10.19 — 10.25</span>
            </div>
            <div className={styles.week} aria-label="示例周安排">
              {['一', '二', '三', '四', '五', '六', '日'].map((day, index) => (
                <div key={day} className={index === 2 ? styles.selectedDay : undefined}>
                  <span>周{day}</span>
                  <strong>{19 + index}</strong>
                  <span>{[0, 2, 4].includes(index) ? '训练' : '休息'}</span>
                </div>
              ))}
            </div>
            <div className={styles.overviewBottom}>
              <div className={styles.today}>
                <p className={styles.eyebrow}>周三 · 全身力量</p>
                <h3>把专注，留给这一组。</h3>
                <p>杠铃深蹲</p>
                <ExerciseRows />
              </div>
              <div className={styles.nextSession}>
                <span>下一次训练</span>
                <strong>
                  周五
                  <br />
                  全身力量
                </strong>
                <p>
                  按计划继续，
                  <br />
                  也可以适时休息。
                </p>
                <span className={styles.sessionArrow} aria-hidden="true">
                  ↗
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  )
}

export function TrainingConcept() {
  return (
    <figure className={styles.training} aria-label="按组记录训练概念界面">
      <ConceptLabel />
      <div className={styles.workout}>
        <div className={styles.workoutTop}>
          <ProductMark />
          <span>周三 · 全身力量</span>
        </div>
        <p className={styles.eyebrow}>训练记录</p>
        <h3>杠铃深蹲</h3>
        <p className={styles.exerciseNote}>每一组的重量与次数，清楚留下。</p>
        <ExerciseRows />
        <div className={styles.workoutFoot}>
          <span>训练备注</span>
          <p>动作稳定，下次继续。</p>
          <span className={styles.check}>3 组记录</span>
        </div>
      </div>
    </figure>
  )
}

export function HistoryConcept() {
  return (
    <figure className={styles.miniConcept} aria-label="训练历史概念界面">
      <ConceptLabel />
      <div className={styles.history}>
        <div className={styles.miniHeading}>
          <span>训练历史</span>
          <span>10 月</span>
        </div>
        {[
          ['21', '周三', '全身力量', '深蹲 · 划船 · 推举'],
          ['19', '周一', '全身力量', '深蹲 · 卧推 · 硬拉'],
          ['16', '周五', '全身力量', '深蹲 · 划船 · 推举'],
        ].map(([date, day, title, description]) => (
          <div className={styles.historyRow} key={date}>
            <div className={styles.historyDate}>
              <strong>{date}</strong>
              <span>{day}</span>
            </div>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span aria-hidden="true">↗</span>
          </div>
        ))}
        <p className={styles.historyNote}>把每一次训练，连成自己的轨迹。</p>
      </div>
    </figure>
  )
}

export function NutritionConcept() {
  return (
    <figure className={styles.miniConcept} aria-label="饮食规划概念界面">
      <ConceptLabel />
      <div className={styles.nutrition}>
        <div className={styles.miniHeading}>
          <span>一天的饮食安排</span>
          <span>周三</span>
        </div>
        {[
          ['早', '早餐', '燕麦、牛奶与鸡蛋', '开启一天'],
          ['午', '午餐', '米饭、鸡肉与时蔬', '好好吃饭'],
          ['晚', '晚餐', '杂粮饭、鱼与蔬菜', '从容收尾'],
        ].map(([mark, title, description, note]) => (
          <div className={styles.meal} key={title}>
            <span className={styles.mealMark}>{mark}</span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span className={styles.mealNote}>{note}</span>
          </div>
        ))}
        <p className={styles.historyNote}>从餐次安排开始，让日常更有条理。</p>
      </div>
    </figure>
  )
}
