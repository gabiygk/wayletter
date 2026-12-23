import { LOOKS as IDS, type LookId } from '../shared/model';
import { Box } from './Box';
import { colors, LOOKS } from './looks';
import type { CSSProperties } from 'react';

/** Small pictures of every look. */
export const LookPicker = ({ now, pick }: { now: LookId; pick: (l: LookId) => void }) => (
  <div className="looks" role="radiogroup" aria-label="Looks">{IDS.map((id) => (
    <button key={id} type="button" role="radio" aria-checked={id === now} style={colors(LOOKS[id]) as CSSProperties} onClick={() => pick(id)}>
      <span className="mini"><i /><i /><i /><i /></span>
      <span className="d">{LOOKS[id].name}</span>
      <span className="mini-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: LOOKS[id].svg }} />
    </button>
  ))}</div>
);

export const LookBox = ({ now, pick, close }: { now: LookId; pick: (l: LookId) => void; close: () => void }) => (
  <Box close={close} className="paper"><h2 className="box-title">Pick a look</h2><p className="box-lead">Everyone on the trip sees it.</p><LookPicker now={now} pick={pick} /><div className="row box-end"><button className="pill ink" onClick={close}>Done</button></div></Box>
);
