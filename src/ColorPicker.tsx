import { DialogBody, DialogButton, DialogButtonPrimary, DialogFooter, DialogHeader, Focusable, ModalRoot, SliderField, gamepadSliderClasses } from "@decky/ui";
import { useLayoutEffect, useState } from "react";
import { checkerboard, colorTracks } from "./colorTracks";
import { t } from "./i18n";

interface Props {
  title: string;
  initial: [number, number, number, number];
  onConfirm: (color: string) => void;
  closeModal: () => void;
  onDismiss: () => void;
}

export function ColorPicker({ title, initial, onConfirm, closeModal, onDismiss }: Props) {
  useLayoutEffect(() => () => onDismiss(), []);
  const [hue, setHue] = useState(initial[0]);
  const [saturation, setSaturation] = useState(initial[1]);
  const [lightness, setLightness] = useState(initial[2]);
  const [alpha, setAlpha] = useState(initial[3]);
  const color = `hsla(${hue}, ${saturation}%, ${lightness}%, ${alpha})`;
  const tracks = colorTracks(hue, saturation, lightness);
  const track = gamepadSliderClasses.SliderTrack;
  const confirm = () => { onConfirm(color); closeModal(); };
  return <ModalRoot onCancel={closeModal}>
    <DialogHeader><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", gap: 12 }}>
      <span>{title}</span>
      <div style={{ width: 40, height: 40, flexShrink: 0, background: checkerboard, backgroundSize: "12px 12px", border: "1px solid #aaa" }}>
        <div style={{ width: "100%", height: "100%", background: color }} />
      </div>
    </div></DialogHeader>
    <DialogBody>
    <style>{`
      .size-viewer-footer button { width: auto; min-width: 0; flex: 1 1 0; }
      .size-viewer-color-picker .${track} { --left-track-color: transparent; --colored-toggles-main-color: transparent; }
      .size-viewer-hue .${track} { background: ${tracks.hue}; }
      .size-viewer-saturation .${track} { background: ${tracks.saturation}; }
      .size-viewer-lightness .${track} { background: ${tracks.lightness}; }
      .size-viewer-alpha .${track} { background-image: ${tracks.alpha}; background-size: 100% 100%, 12px 12px; background-color: #d0d0d0; }
    `}</style>
    <div className="size-viewer-color-picker">
      <div className="size-viewer-hue"><SliderField label={t("hue")} value={hue} min={0} max={360} onChange={setHue} showValue editableValue /></div>
      <div className="size-viewer-saturation"><SliderField label={t("saturation")} value={saturation} min={0} max={100} onChange={setSaturation} showValue editableValue /></div>
      <div className="size-viewer-lightness"><SliderField label={t("lightness")} value={lightness} min={0} max={100} onChange={setLightness} showValue editableValue /></div>
      <div className="size-viewer-alpha"><SliderField label={t("alpha")} value={alpha} min={0} max={1} step={0.1} onChange={setAlpha} showValue editableValue /></div>
    </div>
    </DialogBody>
    <DialogFooter><Focusable className="size-viewer-footer" flow-children="row" tabIndex={-1} noFocusRing style={{ display: "flex", gap: 8, width: "100%" }}>
      <DialogButtonPrimary onClick={confirm}>{t("confirm")}</DialogButtonPrimary>
      <DialogButton onClick={closeModal}>{t("cancel")}</DialogButton>
    </Focusable></DialogFooter>
  </ModalRoot>;
}
