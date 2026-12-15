import { useState } from "react";
import { enter, lobby, start } from "./game";
import { maps, type MapId } from "../shared/maps";
import {
  Play,
  MapPin,
  Settings,
  Rotate3d,
  ChevronRight,
  Crosshair,
  Trophy,
  Users,
  Plus,
  LogIn,
  X,
  Globe,
  Gamepad2,
} from "lucide-react";
export function Lobby({
  ready,
  rotate,
}: {
  ready: boolean;
  rotate: () => void;
}) {
  const { name, online, board, sensitivity, volume, status, map } = lobby(),
    [tab, set] = useState(""),
    [code, setCode] = useState(""),
    [solo, choose] = useState(false);
  return (
    <div className="lobby">
      <div className="profile">
        <div className="avatar">
          <i />
          <i />
        </div>
        <div>
          <input
            aria-label="昵称"
            maxLength={12}
            value={name}
            placeholder="输入昵称"
            onChange={(e) => {
              localStorage.nickname = e.target.value;
              lobby.setState({ name: e.target.value });
            }}
          />
          <small>
            <Users size={14} />
            {online < 0 ? "未连接" : `${online} 人在线`}
          </small>
        </div>
      </div>
      <div className="tools">
        <button aria-label="排行榜" onClick={() => set("排行榜")}>
          <Trophy />
        </button>
        <button aria-label="设置" onClick={() => set("设置")}>
          <Settings />
        </button>
      </div>
      <div className="title">
        <div>TOON</div>
        <div>STRIKE</div>
      </div>
      <div className="actions">
        <div className="map-picker">
          <span>
            <MapPin size={15} /> 选择地图
          </span>
          <div>
            {(Object.keys(maps) as MapId[]).map((id) => (
              <button
                key={id}
                className={map === id ? "selected" : ""}
                aria-pressed={map === id}
                onClick={() => {
                  localStorage.map = id;
                  lobby.setState({ map: id });
                }}
              >
                {maps[id].name}
                {id === "ship" && <em>NEW</em>}
              </button>
            ))}
          </div>
          <small>{maps[map].description}</small>
          {map === "ship" && (
            <small>
              SmileGate ·{" "}
              <a
                href="/assets/transport-ship/SOURCE.md"
                target="_blank"
                rel="noreferrer"
              >
                社区移植作者与资源来源
              </a>
            </small>
          )}
        </div>
        <div className="tabs">
          <button
            className={!solo ? "active" : ""}
            onClick={() => choose(false)}
          >
            <Globe size={17} />
            联机对战
          </button>
          <button className={solo ? "active" : ""} onClick={() => choose(true)}>
            <Gamepad2 size={18} />
            单机训练
          </button>
        </div>
        <button
          className="go"
          disabled={!ready}
          onClick={() => (solo ? start() : enter("quick"))}
        >
          <Play fill="currentColor" />{" "}
          {!ready ? "加载中…" : solo ? "开始对战" : "快速匹配"} <ChevronRight />
        </button>
        <div className="row">
          {solo ? (
            <button
              className="range"
              disabled={!ready}
              onClick={() => start(true)}
            >
              <Crosshair size={19} />
              靶场训练
            </button>
          ) : (
            <>
              <button disabled={!ready} onClick={() => enter("create")}>
                <Plus size={18} />
                创建房间
              </button>
              <button disabled={!ready} onClick={() => set("加入房间")}>
                <LogIn size={18} />
                加入房间
              </button>
            </>
          )}
        </div>
        {status && <small className="status">{status}</small>}
      </div>
      <button className="rotate" onClick={rotate}>
        <Rotate3d /> 查看角色
      </button>
      <div className="location">
        <MapPin />
        {maps[map].name}
      </div>
      {tab && (
        <div className="veil">
          <article>
            <button className="close" aria-label="关闭" onClick={() => set("")}>
              <X />
            </button>
            <h1>{tab}</h1>
            {tab === "加入房间" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  set("");
                  enter("join", code);
                }}
              >
                <input
                  required
                  autoFocus
                  aria-label="房间码"
                  value={code}
                  minLength={6}
                  maxLength={6}
                  placeholder="六位房间码"
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                />
                <button>进入对战</button>
              </form>
            ) : tab === "设置" ? (
              <>
                {(["sensitivity", "volume"] as const).map((k) => (
                  <label key={k}>
                    {k === "volume" ? "音量" : "鼠标灵敏度"}
                    <input
                      type="range"
                      min={k === "volume" ? 0 : 0.2}
                      max={k === "volume" ? 1 : 2.5}
                      step={0.05}
                      value={k === "volume" ? volume : sensitivity}
                      onChange={(e) => {
                        localStorage[k] = e.target.value;
                        lobby.setState({ [k]: Number(e.target.value) });
                      }}
                    />
                    {Math.round((k === "volume" ? volume : sensitivity) * 100)}%
                  </label>
                ))}
              </>
            ) : (
              <>
                <p>本次服务器运行期间 · 单局击杀前十</p>
                {board.length ? (
                  <table>
                    <tbody>
                      {board.map((p, i) => (
                        <tr key={i}>
                          <td>#{i + 1}</td>
                          <td>{p.name}</td>
                          <td>{p.k} 击杀</td>
                          <td>{p.a} 助攻</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p>还没有完成的联机对局</p>
                )}
              </>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
