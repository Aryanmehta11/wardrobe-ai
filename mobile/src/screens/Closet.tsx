import React, { useState } from 'react';
import { View } from 'react-native';
import type { Piece } from '../closet';
import type { Draft } from '../scan/draft';
import { useCloset } from '../useCloset';
import CameraScreen from './CameraScreen';
import CheckScreen from './CheckScreen';
import GoesWithScreen from './GoesWithScreen';
import HomeScreen from './HomeScreen';
import MyClothesScreen from './MyClothesScreen';
import PieceScreen from './PieceScreen';
import ProblemScreen from './ProblemScreen';
import SavedScreen from './SavedScreen';

type Props = { userId: string; name: string; onSignOut: () => Promise<void> };

/** Everything she sees once signed in: her clothes, and the way from a photo to a saved piece. */
export default function Closet({ userId, name, onSignOut }: Props) {
  const closet = useCloset(userId);
  const { pieces, disliked, step, draft, notice } = closet;
  const piece = 'id' in step && Array.isArray(pieces) ? pieces.find(({ id }) => id === step.id) : undefined;
  const clothes = Array.isArray(pieces) ? pieces : null;
  const at = 'id' in step && !piece ? closet.list : step.at; // a piece that is gone leaves her in the list

  return (
    <View style={{ flex: 1 }}>
      {/* Hidden rather than closed, so she comes back to the same place in her clothes. */}
      <View style={{ flex: 1, display: at === 'closet' ? 'flex' : 'none' }}>
        <HomeScreen
          name={name}
          pieces={pieces}
          disliked={disliked}
          waiting={draft}
          notice={notice}
          removed={closet.removed}
          onScan={closet.openCamera}
          onContinue={closet.check}
          onOpen={closet.open}
          onSeeAll={closet.seeAll}
          onDislike={closet.dislike}
          onUndo={closet.undoRemove}
          onSignOut={onSignOut}
        />
      </View>
      {closet.list === 'clothes' && (
        <View style={{ flex: 1, display: at === 'clothes' ? 'flex' : 'none' }}>
          <MyClothesScreen
            pieces={clothes ?? []}
            notice={notice}
            removed={closet.removed}
            onBack={closet.goHome}
            onScan={closet.openCamera}
            onOpen={closet.open}
            onUndo={closet.undoRemove}
          />
        </View>
      )}
      {(step.at === 'camera' || step.at === 'scanning') && (
        <CameraScreen scanning={step.at === 'scanning'} onPhoto={closet.read} onClose={closet.leave} />
      )}
      {step.at === 'problem' && (
        <ProblemScreen why={step.why} picture={draft?.cutout ?? null} onRetake={closet.retake} onByHand={closet.check} />
      )}
      {step.at === 'check' && draft && (
        <CheckScreen key={draft.id} draft={draft} saving={closet.saving} onChange={closet.change} onSave={closet.save} onOther={closet.retake} />
      )}
      {step.at === 'saved' && (
        <SavedScreen piece={step.piece} closet={clothes} disliked={disliked} onOpen={closet.open} onNext={closet.openCamera} onDone={closet.leave} />
      )}
      {step.at === 'goes with' && piece && (
        <GoesWithScreen
          piece={piece}
          closet={clothes!}
          disliked={disliked}
          notice={notice}
          onBack={closet.leave}
          onFavourite={() => closet.update(piece.id, { is_favourite: !piece.favourite })}
          onDetails={() => closet.showDetails(piece.id)}
          onDislike={closet.dislike}
        />
      )}
      {step.at === 'piece' && piece && (
        <PieceScreen
          piece={piece}
          notice={notice}
          onBack={() => closet.leaveDetails(piece.id)}
          onFavourite={() => closet.update(piece.id, { is_favourite: !piece.favourite })}
          onFits={() => closet.update(piece.id, { fits_now: !piece.fitsNow })}
          onFix={() => closet.fix(piece.id)}
          onMatch={() => closet.open(piece)}
          onRemove={() => closet.remove(piece)}
        />
      )}
      {step.at === 'fix' && piece && (
        <Fix piece={piece} saving={closet.saving} onSave={(changed) => closet.saveFix(piece, changed)} onCancel={() => closet.showDetails(piece.id)} />
      )}
    </View>
  );
}

type FixProps = { piece: Piece; saving: 'idle' | 'busy' | 'failed'; onSave: (changed: Draft) => void; onCancel: () => void };

/** The same questions as after a scan, with her saved answers filled in. */
function Fix({ piece, saving, onSave, onCancel }: FixProps) {
  const { id, kind, colour, patterned, accents, dressiness, moods, photo, photoPath } = piece;
  const [draft, setDraft] = useState<Draft>({ id, kind, colour, patterned, accent: accents[0] ?? null, dressiness, moods, cutout: photo, kinds: [kind], colours: [colour], seconds: 0 });
  return <CheckScreen saved draft={draft} photoPath={photoPath ?? undefined} saving={saving} onChange={setDraft} onSave={() => onSave(draft)} onOther={onCancel} />;
}
