import metadata from '../../block.json';

/**
 * Prepare params for jarallax init.
 *
 * @param {Object} attrs - block attributes
 * @return {Object}
 */
export default function prepareJarallaxParams(attrs) {
  const result = {
    imageBackgroundSize: attrs.imageBackgroundSize || 'cover',
    imageBackgroundPosition: attrs.imageBackgroundPosition || '50% 50%',
  };

  let { video } = attrs;

  switch (attrs.type) {
    case 'video':
      video = '';
      if (attrs.videoMp4) {
        video += `mp4:${attrs.videoMp4}`;
      }
      if (attrs.videoOgv) {
        video += `${video ? ',' : ''}ogv:${attrs.videoOgv}`;
      }
      if (attrs.videoWebm) {
        video += `${video ? ',' : ''}webm:${attrs.videoWebm}`;
      }
    // eslint-disable-next-line
    case 'yt_vm_video':
      if (video) {
        result.video = video;
        if (attrs.videoStartTime) {
          result.videoStartTime = attrs.videoStartTime;
        }
        if (attrs.videoEndTime) {
          result.videoEndTime = attrs.videoEndTime;
        }
        if (attrs.videoVolume) {
          result.videoVolume = attrs.videoVolume;
        }
        if (!attrs.videoLoop) {
          result.videoLoop = attrs.videoLoop;
        }
        if (attrs.videoAlwaysPlay) {
          result.videoAlwaysPlay = attrs.videoAlwaysPlay;
        }
        if (attrs.videoYoutubeNoCookie) {
          result.videoYoutubeHost = 'https://www.youtube-nocookie.com';
        }
        result.videoMobile = attrs.videoMobile;
      }
      break;
    default:
      break;
  }

  if (attrs.type !== 'color' && attrs.parallax) {
    result.parallax = attrs.parallax;

    // An empty field. WordPress fills in the default when it reads the block, so the saved markup needs it too.
    const parallaxSpeed = attrs.parallaxSpeed ?? metadata.attributes.parallaxSpeed.default;

    // We have to check for an empty string, because 0 value is also valid.
    if (parallaxSpeed !== '') {
      result.parallaxSpeed = parallaxSpeed;
    }

    result.parallaxMobile = attrs.parallaxMobile;
  }

  return result;
}
