import { useEffect, useState } from "react";
import { continueRender, delayRender, staticFile } from "remotion";

// 3D 장면에서 캔버스에 그려 넣는 이미지. 3D 장면을 띄우기 전에 다 불러 둡니다
// (불러오기 전에 장면을 그리면 첫 프레임에 빈 종이가 찍힙니다).

/** MED-CORE/docs/응급환자개인카드_MC-20260721-A03-1315.pdf 1쪽 */
export let CARD_IMAGE: HTMLImageElement | null = null;

export const useWorldAssets = () => {
  const [ready, setReady] = useState(CARD_IMAGE !== null);
  const [handle] = useState(() => (CARD_IMAGE ? null : delayRender("응급환자 개인카드 이미지")));
  useEffect(() => {
    if (CARD_IMAGE) return;
    const im = new Image();
    im.onload = () => {
      CARD_IMAGE = im;
      setReady(true);
      if (handle !== null) continueRender(handle);
    };
    im.onerror = () => {
      throw new Error("public/emergency-card.png 을 불러오지 못했습니다");
    };
    im.src = staticFile("emergency-card.png");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ready;
};
