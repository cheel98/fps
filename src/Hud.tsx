import {
  Crosshair,
  Heart,
  Shield,
  Skull,
  RotateCcw,
  House,
  Play,
  Trophy,
} from "lucide-react";
import {
  feedback,
  home,
  lock,
  match,
  me,
  scoped,
  rematch,
  ui,
  lobby,
} from "./game";
import { duration, guns } from "../shared/match";
import { maps } from "../shared/maps";
function Radar() {
  const map = maps[match.map];
  const layout = map.blocks.map(([x, z, w, d], i) => (
    <rect
      key={i}
      x={x - w / 2}
      y={z - d / 2}
      width={w}
      height={d}
      rx=".35"
      fill="#998dc3"
    />
  ));
  return (
    <svg className="radar" viewBox={map.radar}>
      {layout}
      {match.players
        .filter((p) => !p.dead && p !== me)
        .map((p) => (
          <circle
            key={p.id}
            cx={p.x}
            cy={p.z}
            r="1.15"
            fill={p.team ? "#ff375d" : "#38dfff"}
            stroke="white"
            strokeWidth=".36"
          />
        ))}
      <path
        d="M0 -2.5L1.8 1.6 0 .9 -1.8 1.6Z"
        transform={`translate(${me.x},${me.z}) rotate(${(-me.yaw * 180) / Math.PI})`}
        stroke="#251941"
        strokeWidth=".4"
        fill="#ffe626"
      />
    </svg>
  );
}
function Menu({ end }: { end: boolean }) {
  const [a, b] = match.scores,
    range = ui.getState().range;
  return (
    <div className="veil">
      <article>
        <h1>
          {!end
            ? "游戏菜单"
            : range
              ? "训练完成"
              : a === b
                ? "平局"
                : a > b === (me.team === 0)
                  ? "胜利"
                  : "失败"}
        </h1>
        {end ? (
          <>
            <h2>
              <Trophy />
              {a} : {b}
            </h2>
            <table>
              <thead>
                <tr>
                  {["队员", "击杀", "死亡", "助攻", "K/D"].map((s) => (
                    <th key={s}>{s}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {match.players
                  .filter((p) => !p.target)
                  .map((p) => (
                    <tr key={p.id}>
                      <td style={{ color: p.team ? "#ff3564" : "#2166ec" }}>
                        {p.bot ? "BOT · " : ""}
                        {p.name}
                      </td>
                      <td>{p.k}</td>
                      <td>{p.d}</td>
                      <td>{p.a}</td>
                      <td>{(p.k / Math.max(1, p.d)).toFixed(2)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </>
        ) : (
          <div className="tips">
            {lobby.getState().code && (
              <>
                房间 {lobby.getState().code} · 联机对局继续计时
                <br />
              </>
            )}
            WASD 移动　Shift 冲刺　Ctrl 下蹲　Space 跳跃
            <br />
            左键射击　R 换弹　1 / 2 / 3 切换武器
            <br />
            选择 AWM 后按住右键开镜
          </div>
        )}
        <div className="buttons">
          <button onClick={end ? rematch : lock}>
            {end ? <RotateCcw /> : <Play />}
            {end ? "再来一局" : "继续游戏"}
          </button>
          <button onClick={home}>
            <House />
            返回大厅
          </button>
        </div>
      </article>
    </div>
  );
}
export function Hud() {
  const { code, waiting, status } = lobby();
  const { locked, page, range } = ui();
  if (page === "end" || !locked) return <Menu end={page === "end"} />;
  const { tick, scores } = match,
    seconds = Math.ceil((duration - tick) / 60),
    gun = guns[me.slot],
    hit = tick - feedback.hit < 13;
  return (
    <div className="hud">
      {code && (
        <div className="roomcode">
          房间 <b>{code}</b>　
          {status ||
            (waiting
              ? "等待另一位玩家加入"
              : `${match.players.filter((p) => !p.bot).length} 人在线`)}
        </div>
      )}
      {scoped() && <div className="scope" />}
      {tick - feedback.hurt < 14 && <div className="hurt" />}
      {tick - feedback.spawn < 20 && <div className="spawn" />}
      <div className="map">
        <Radar />
        <b>{maps[match.map].name}</b>
        <b>
          {range
            ? "固定靶训练"
            : code
              ? `${me.team ? "红" : "蓝"}队 · ${code}`
              : "蓝队　3 v 3"}
        </b>
      </div>
      <div className="score">
        <strong>{scores[0]}</strong>
        <b>
          {Math.floor(seconds / 60)}:{("0" + (seconds % 60)).slice(-2)}
        </b>
        <strong>{scores[1]}</strong>
      </div>
      <div className="feed">
        {feedback.feed
          .filter((e) => tick - e.tick < 260)
          .map((e, i) => (
            <div key={i}>
              {[e.by, e.victim].map((p, j) => (
                <span key={j} className={p.team ? "red" : "blue"}>
                  {j === 1 && <Skull size={16} />}
                  {p.bot && !p.target ? "BOT · " : ""}
                  {p.name}
                </span>
              ))}
            </div>
          ))}
      </div>
      {me.dead ? (
        <div className="died">
          已被击倒 · {Math.ceil((me.dead - tick) / 60)} 秒后复活
        </div>
      ) : (
        <>
          <div className={"reticle " + (hit ? "hit" : "")}>
            {[0, 90, 180, 270].map((a) => (
              <i
                key={a}
                style={{ transform: `rotate(${a}deg) translateY(-11px)` }}
              />
            ))}
          </div>
          {tick - feedback.hit < 27 && (
            <div className="damage" key={feedback.hit}>
              {feedback.damage}
            </div>
          )}
          {tick - feedback.kill < 82 && (
            <div className="kill">
              <Skull /> 击倒 {feedback.victim}
            </div>
          )}
          {me.reload > 0 && (
            <div className="reload">
              换弹中{" "}
              <progress
                value={gun.reload - me.reload + tick}
                max={gun.reload}
              />
            </div>
          )}
        </>
      )}
      <div className="life">
        <div className="avatar">
          <i />
          <i />
        </div>
        <div>
          <b>
            <Heart fill="#ff4168" /> {me.hp} <Shield fill="#38cfff" />
            {me.armor}
          </b>
          <div className="health">
            <i style={{ width: me.hp + "%" }} />
          </div>
        </div>
      </div>
      <div className="ammo">
        <div>
          <Crosshair size={16} />
          {gun.name}
        </div>
        <b>
          {me.ammo[me.slot]} <small>/ {me.reserve[me.slot]}</small>
        </b>
        <span>
          {me.ammo[me.slot] === 0 && !me.reserve[me.slot]
            ? "弹药耗尽 · 切换武器"
            : "R 换弹　1 2 3 切换"}
        </span>
      </div>
    </div>
  );
}
