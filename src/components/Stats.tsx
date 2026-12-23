import { PILOT } from "../data/pilot";

export function Stats() {
  return <dl className="stats-grid grid grid-cols-2 border-y border-rule lg:grid-cols-4">
    <div><dt>Successful executions</dt><dd>{PILOT.successfulExecutions}<span>/{PILOT.executions}</span></dd></div>
    <div><dt>Acceptance criteria passed</dt><dd>{PILOT.acceptancePassed}<span>/{PILOT.acceptanceTotal}</span></dd></div>
    <div><dt>Specification formats</dt><dd>{PILOT.formats}</dd></div>
    <div><dt>Validated real-world tasks</dt><dd>{PILOT.tasks}</dd></div>
  </dl>;
}
