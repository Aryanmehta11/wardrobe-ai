import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import type { Piece } from '../closet';
import type { Draft } from '../scan/draft';
import { useCloset } from '../useCloset';
import Tabs from '../components/Tabs';
import CameraScreen from './CameraScreen';
import CheckScreen from './CheckScreen';
import GoesWithScreen from './GoesWithScreen';
import HomeScreen from './HomeScreen';
import MyClothesScreen from './MyClothesScreen';
import OutfitScreen from './OutfitScreen';
import PhotosScreen, { photoNews, tilesOf } from './PhotosScreen';
import PieceScreen from './PieceScreen';
import ProblemScreen from './ProblemScreen';
import ProfileScreen from './ProfileScreen';
import SavedOutfitsScreen from './SavedOutfitsScreen';
import SavedScreen from './SavedScreen';
import WishlistScreen from './WishlistScreen';

type Props = { userId: string; name: string; onSignOut: () => Promise<void> };

/** Everything she sees once signed in: her clothes, and the way from a photo to a saved piece. */
export default function Closet({ userId, name, onSignOut }: Props) {
  const closet = useCloset(userId);
  const { pieces, disliked, outfits, saved, wishes, step, list, draft, notice } = closet;
  const clothes = Array.isArray(pieces) ? pieces : null;
  const { photos, working, said } = closet.photos;
  const tiles = useMemo(() => tilesOf(photos, clothes ?? []), [photos, clothes]);
  // The one she is filling in counts once, as the piece waiting to be saved.
  const unfinished = photos.filter(({ id, state }) => state !== 'saved' && id !== draft?.id).length;
  const wished = Array.isArray(wishes) ? wishes : [];
  const pieceId = 'id' in step ? step.id : undefined;
  const piece = pieceId ? clothes?.find(({ id }) => id === pieceId) : undefined;
  const outfit = step.at === 'outfit' ? saved.find(({ id }) => id === step.savedId) : undefined;
  // A piece or outfit that is gone leaves her in the list.
  const at = (pieceId && !piece) || (step.at === 'outfit' && step.savedId && !outfit) ? list : step.at;
  const shown = (screen: string) => ({ flex: 1, display: at === screen ? 'flex' : 'none' }) as const;

  return (
    <View style={{ flex: 1 }}>
      {/* Hidden rather than closed, so she comes back to the same place in her clothes. */}
      <View style={shown('closet')}>
        <HomeScreen
          name={name}
          pieces={pieces}
          disliked={disliked}
          saved={saved}
          waiting={draft}
          photoNews={photoNews(tiles.filter(({ id }) => id !== draft?.id), working)}
          notice={notice}
          removed={closet.removed}
          onScan={() => closet.openCamera()}
          onContinue={closet.check}
          onPhotos={() => closet.showList('photos')}
          onOpen={closet.open}
          onSeeAll={closet.seeAll}
          onDislike={closet.dislike}
          onSwap={closet.tryPieces}
          onUndo={closet.undoRemove}
        />
      </View>
      {list === 'clothes' && (
        <View style={shown('clothes')}>
          <MyClothesScreen
            pieces={clothes ?? []}
            notice={notice}
            removed={closet.removed}
            onBack={closet.goHome}
            onScan={() => closet.openCamera()}
            onOpen={closet.open}
            onUndo={closet.undoRemove}
          />
        </View>
      )}
      {list === 'photos' && (
        <View style={shown('photos')}>
          <PhotosScreen
            tiles={tiles}
            added={photos.length > 0}
            fresh={tiles.filter(({ id }) => photos.some((p) => p.id === id && !p.earlier)).length}
            working={working}
            said={said}
            onBack={closet.goHome}
            onOpen={closet.open}
            onCheck={({ id }) => closet.fix(id, true)}
            onProblem={(photo) => void closet.openPhoto(photo)}
            onRetry={closet.photos.retry}
            onMore={() => closet.openCamera()}
            onSeeAll={closet.seeAll}
          />
        </View>
      )}
      {(list === 'outfits' || list === 'wishlist') && (
        <View style={shown('outfits')}>
          <SavedOutfitsScreen
            outfits={saved}
            closet={clothes ?? []}
            state={outfits === 'unavailable' || pieces === 'unavailable' ? 'unavailable' : !outfits || !pieces ? 'loading' : closet.outfitsOld ? 'old' : 'ready'}
            said={(step.at === 'outfits' && step.said) || ''}
            onOpen={closet.openOutfit}
            onFavourite={closet.favouriteOutfit}
            onWishlist={() => closet.showList('wishlist')}
          />
        </View>
      )}
      {at === 'wishlist' && (
        <WishlistScreen wishes={wishes} old={closet.wishesOld} closet={clothes ?? []} onBack={() => closet.showList('outfits')} onScan={() => closet.openCamera()} onWish={closet.setWish} />
      )}
      {step.at === 'profile' && (
        <ProfileScreen
          name={name}
          waiting={unfinished + (draft ? 1 : 0)}
          deleting={step.deleting}
          said={step.said ?? ''}
          onSignOut={onSignOut}
          onAskDelete={(asking) => closet.setStep({ at: 'profile', deleting: asking ? 'asking' : undefined })}
          onDelete={() => void closet.deleteAccount(onSignOut)}
        />
      )}
      {/* No way out while her account is being deleted, so she always sees how it ended. */}
      {at === list && list !== 'wishlist' && list !== 'photos' && !(step.at === 'profile' && step.deleting === 'busy') && <Tabs list={list} name={name} onShow={closet.showList} />}
      {step.at === 'outfit' && at === 'outfit' && clothes && (
        <OutfitScreen
          key={step.savedId ?? 'suggestion'}
          start={step.start}
          tapped={step.tapped}
          outfit={outfit}
          saved={saved}
          closet={clothes}
          onBack={() => closet.setStep(step.back)}
          onSave={closet.saveLook}
          onWear={closet.wear}
          onOpen={closet.openOutfit}
          onDelete={closet.removeOutfit}
        />
      )}
      {(step.at === 'camera' || step.at === 'scanning') && (
        <CameraScreen
          title={step.id ? 'New photo' : 'Add clothes'}
          scanning={step.at === 'scanning'}
          onPhoto={(photo) => void (step.id ? closet.readAgain(photo, step.id) : closet.usePicked([photo]))}
          onPhotos={step.id ? undefined : closet.usePicked}
          onClose={() => (step.at === 'scanning' ? closet.stopScan(step.id) : step.id ? closet.showDetails(step.id) : closet.leave())}
        />
      )}
      {step.at === 'problem' && (step.id ? (
        <ProblemScreen why={step.why} picture={null} onBack={() => closet.retake(step.id)} onRetake={() => closet.retake(step.id)} onKeepOld={() => closet.showDetails(step.id!)} />
      ) : (
        <ProblemScreen why={step.why} picture={draft?.cutout ?? null} onBack={() => closet.retake()} onRetake={() => closet.retake()} onByHand={closet.check} onLeaveOut={closet.fromList ? closet.leaveOut : undefined} />
      ))}
      {step.at === 'new photo' && piece && (
        <ProblemScreen
          why="new photo"
          picture={step.cutout}
          saving={closet.saving}
          onBack={() => closet.showDetails(piece.id)}
          onUse={() => void closet.usePhoto(piece, step.path, step.cutout)}
          onRetake={() => closet.retake(piece.id)}
          onKeepOld={() => closet.showDetails(piece.id)}
        />
      )}
      {step.at === 'check' && draft && (
        <CheckScreen key={draft.id} draft={draft} saving={closet.saving} onChange={closet.change} onSave={closet.save} onBack={closet.leave} onOther={() => closet.retake()} />
      )}
      {step.at === 'saved' && (
        <SavedScreen piece={step.piece} closet={clothes} disliked={disliked} wishes={wished} onWish={closet.setWish} onOpen={closet.open} onNext={() => closet.openCamera()} onDone={closet.leave} />
      )}
      {step.at === 'goes with' && piece && (
        <GoesWithScreen
          piece={piece}
          closet={clothes!}
          disliked={disliked}
          wishes={wished}
          onWish={closet.setWish}
          saved={saved}
          startsIn={step.mood}
          notice={notice}
          onBack={closet.leave}
          onFavourite={() => closet.setFavourite(piece, !piece.favourite)}
          onDetails={() => closet.showDetails(piece.id)}
          onDislike={closet.dislike}
          onSwap={(chosen) => closet.tryPieces(chosen, piece.id)}
          onSave={closet.saveLook}
          onWear={closet.wear}
          onOpenOutfit={closet.openOutfit}
        />
      )}
      {step.at === 'piece' && piece && (
        <PieceScreen
          piece={piece}
          notice={notice || step.said || ''}
          usedIn={Array.isArray(outfits) ? saved.filter((o) => o.pieces.includes(piece.id)).length : null}
          removing={closet.removing.includes(piece.id)}
          onBack={() => closet.leaveDetails(piece.id)}
          onFavourite={() => closet.setFavourite(piece, !piece.favourite)}
          onFits={() => closet.setFits(piece, !piece.fitsNow)}
          onFix={() => closet.fix(piece.id)}
          onPhoto={() => closet.openCamera(piece.id)}
          onMatch={() => closet.open(piece)}
          onRemove={() => closet.remove(piece)}
        />
      )}
      {step.at === 'fix' && piece && (
        <Fix
          piece={piece}
          guesses={photos.find(({ id }) => id === piece.id)?.guesses}
          saving={closet.saving}
          onSave={(changed, scanned) => closet.saveFix(piece, changed, scanned, step.checking)}
          onCancel={() => (step.checking ? closet.leave() : closet.showDetails(piece.id))}
        />
      )}
    </View>
  );
}

type FixProps = {
  piece: Piece;
  /** The scanner's guesses, for a piece from one of the photos she just added. */
  guesses?: Pick<Draft, 'kinds' | 'colours'>;
  saving: 'idle' | 'busy' | 'failed';
  onSave: (changed: Draft, scanned: boolean) => void;
  onCancel: () => void;
};

/** The same questions as after a scan, with her saved answers filled in. */
function Fix({ piece, guesses, saving, onSave, onCancel }: FixProps) {
  const { id, kind, colour, patterned, accents, dressiness, moods, photo, photoPath, needsCheck } = piece;
  const [draft, setDraft] = useState<Draft>({ id, kind, colour, patterned, accent: accents[0] ?? null, dressiness, moods, cutout: photo, kinds: [kind], colours: [colour], seconds: 0, ...guesses });
  // A piece still to be checked is saved with the scanner's first guesses.
  return <CheckScreen saved checking={needsCheck} draft={draft} photoPath={photoPath ?? undefined} saving={saving} onChange={setDraft} onSave={() => onSave(draft, !!guesses || !!needsCheck)} onBack={onCancel} onOther={onCancel} />;
}
