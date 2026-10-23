import { Link } from "react-router"
export function Brand() { return <Link to="/" className="brand" aria-label="迹，返回首页"><picture><source media="(prefers-color-scheme: dark)" srcSet="/brand/ji-logo-dark.svg"/><img src="/brand/ji-logo-light.svg" alt="" width="40" height="44"/></picture><span>迹</span></Link> }
