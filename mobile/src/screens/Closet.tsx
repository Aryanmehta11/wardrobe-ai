import React from 'react';
import { useCloset } from '../useCloset';
import CameraScreen from './CameraScreen';
import CheckScreen from './CheckScreen';
import HomeScreen from './HomeScreen';
import ProblemScreen from './ProblemScreen';
import SavedScreen from './SavedScreen';

type Props = { userId: string; name: string; onSignOut: () => Promise<void> };

/** Everything she sees once signed in: her clothes, and the way from a photo to a saved piece. */
export default function Closet({ userId, name, onSignOut }: Props) {
  const { pieces, step, draft, saving, openCamera, read, change, check, save, retake, leave } = useCloset(userId);

  if (step.at === 'camera' || step.at === 'scanning') {
    return <CameraScreen scanning={step.at === 'scanning'} onPhoto={read} onClose={leave} />;
  }
  if (step.at === 'problem') {
    return <ProblemScreen why={step.why} picture={draft?.cutout ?? null} onRetake={retake} onByHand={check} />;
  }
  if (step.at === 'check' && draft) {
    return <CheckScreen key={draft.id} draft={draft} saving={saving} onChange={change} onSave={save} onRetake={retake} />;
  }
  if (step.at === 'saved') return <SavedScreen piece={step.piece} onNext={openCamera} onDone={leave} />;
  return <HomeScreen name={name} pieces={pieces} waiting={draft} onScan={openCamera} onContinue={check} onSignOut={onSignOut} />;
}
