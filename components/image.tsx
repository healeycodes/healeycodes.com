import siteConfig from "../siteConfig.json";

import Image, { ImageProps } from "next/image";

function imageResize(imageWidth: number, imageHeight: number, requestedWidth?: number) {
  const naturalWidth = Math.min(imageWidth, siteConfig.LAYOUT_WIDTH);
  const width = requestedWidth
    ? Math.min(requestedWidth, naturalWidth)
    : naturalWidth;
  const height = imageHeight * (width / imageWidth);
  return { width, height };
}

type SpacedImageProps = Omit<ImageProps, "width" | "height"> & {
  originalWidth: number;
  originalHeight: number;
  // From markdown attributes, so these may be strings.
  width?: number | string;
  height?: number | string;
};

export default function SpacedImage(props: SpacedImageProps) {
  const { originalWidth, originalHeight, width: requestedWidth, height: _requestedHeight, alt, ...rest } = props;
  const pixelWidth = Number(requestedWidth);
  const { width, height } = imageResize(
    originalWidth,
    originalHeight,
    Number.isFinite(pixelWidth) && pixelWidth > 0 ? pixelWidth : undefined,
  );

  return (
    <span className="spacer">
      <Image style={{
        display: 'block',
        marginInline: 'auto',
        maxWidth: '100%',
        height: 'auto',
      }} {...rest} alt={alt} width={width} height={height} />
      <style jsx>{`
        .spacer {
          padding-top: 16px;
          padding-bottom: 16px;
        }
      `}</style>
    </span>
  );
}
