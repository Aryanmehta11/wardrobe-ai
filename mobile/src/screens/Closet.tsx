import React, { useState } from 'react';
import { View } from 'react-native';
import type { Piece } from '../closet';
import type { Draft } from '../scan/draft';
import { useCloset } from '../useCloset';
import CameraScreen from './CameraScreen';
import CheckScreen from './CheckScreen';
import HomeScreen from './HomeScreen';
import PieceScreen from './PieceScreen';
import ProblemScreen from './ProblemScreen';
import SavedScreen from './SavedScreen';

type Props = { userId: string; name: string; onSignOut: () => Promise<void> };

/** Everything she sees once signed in: her clothes, and the way from a photo to a saved piece. */
export default function Closet({ userId, name, onSignOut }: Props) {
  const closet = useCloset(userId);
  const { pieces, step, draft, notice } = closet;
  const piece = 'id' in step && Array.isArray(pieces) ? pieces.find(({ id }) => id === step.id) : undefined;
  const away = step.at !== 'closet' && !('id' in step && !piece);

  return (
    <View style={{ flex: 1 }}>
      {/* Hidden rather than closed, so she comes back to the same place in her clothes. */}
      <View style={{ flex: 1, display: away ? 'none' : 'flex' }}>
        <HomeScreen
          name={name}
          pieces={pieces}
          waiting={draft}
          notice={notice}
          removed={closet.removed}
          onScan={closet.openCamera}
          onContinue={closet.check}
          onOpen={closet.open}
          onUndo={closet.undoRemove}
          onSignOut={onSignOut}
        />
      </View>
      {(step.at === 'camera' || step.at === 'scanning') && (
        <CameraScreen scanning={step.at === 'scanning'} onPhoto={closet.read} onClose={closet.leave} />
      )}
      {step.at === 'problem' && (
        <ProblemScreen why={step.why} picture={draft?.cutout ?? null} onRetake={closet.retake} onByHand={closet.check} />
      )}
      {step.at === 'check' && draft && (
        <CheckScreen key={draft.id} draft={draft} saving={closet.saving} onChange={closet.change} onSave={closet.save} onOther={closet.retake} />
      )}
      {step.at === 'saved' && <SavedScreen piece={step.piece} onNext={closet.openCamera} onDone={closet.leave} />}
      {step.at === 'piece' && piece && (
        <PieceScreen
          piece={piece}
          notice={notice}
          onBack={closet.leave}
          onFavourite={() => closet.update(piece.id, { is_favourite: !piece.favourite })}
          onFix={() => closet.fix(piece.id)}
          onRemove={() => closet.remove(piece)}
        />
      )}
      {step.at === 'fix' && piece && (
        <Fix piece={piece} saving={closet.saving} onSave={(changed) => closet.saveFix(piece.id, changed)} onCancel={() => closet.open(piece.id)} />
      )}
    </View>
  );
}

type FixProps = { piece: Piece; saving: 'idle' | 'busy' | 'failed'; onSave: (changed: Draft) => void; onCancel: () => void };

/** The same questions as after a scan, with her saved answers filled in. */
function Fix({ piece, saving, onSave, onCancel }: FixProps) {
  const { id, kind, colour, dressiness, moods, photo, photoPath } = piece;
  const [draft, setDraft] = useState<Draft>({ id, kind, colour, dressiness, moods, cutout: photo, kinds: [kind], colours: [colour], seconds: 0 });
  return <CheckScreen saved draft={draft} photoPath={photoPath ?? undefined} saving={saving} onChange={setDraft} onSave={() => onSave(draft)} onOther={onCancel} />;
}
