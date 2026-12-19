import VideoStudio from './VideoStudio'
import { NavLink } from './Navbar'
import { CAPTIONS_FAQ } from '../seo'

export default function CaptionsPage({ onNavigate }: { onNavigate: (to: string) => void }) {
  return (
    <>
      <nav className="breadcrumbs" aria-label="Breadcrumb">
        <NavLink href="/" onNavigate={onNavigate}>Home</NavLink>
        <span aria-hidden="true">›</span>
        <a href="/#video-tools">Video tools</a>
        <span aria-hidden="true">›</span>
        <span aria-current="page">Remove captions from video</span>
      </nav>

      <VideoStudio ariaLabel="Remove captions from a video">
        <section className="hero">
          <div className="hero__inner">
            <h1 className="hero__title">Remove captions from video</h1>
            <p className="hero__subtitle">
              Remove captions from video when the words are baked into the picture, and let AI reconstruct
              the area behind the lettering.
            </p>
          </div>
        </section>
      </VideoStudio>

      <section className="section section--alt">
        <h2 className="section__title">What counts as a caption when you remove captions?</h2>
        <div className="caption-copy">
          <p>
            Captions make spoken content accessible by showing dialogue and often identifying speakers, music,
            or other meaningful sounds. Subtitles commonly translate or transcribe speech; in everyday use the
            terms overlap. A caption can be plain text, a colorful label, or a sequence of styled words timed
            to a voice.
          </p>
          <p>
            CC means closed captions: a separate, selectable track that a player can show or hide. Open captions are
            visible in the picture itself. Once exported as burned-in captions, their letters are part of each
            affected frame rather than an editable layer. Check the player settings first: turning off a separate
            track is simpler than processing the picture. This distinction matters whether you call the task
            caption cleanup, a cc remover from video, or video caption removal: a selectable CC track should be
            switched off or edited in the source, while text baked into pixels needs visual reconstruction. A
            cc remover from video applies only to that second case.
          </p>
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">How to remove captions that are baked into a video</h2>
        <div className="caption-copy">
          <p>
            When text has been flattened into a video, the pixels under the letters are no longer available as
            a separate layer. To remove captions from video, the tool detects the text frame by frame and uses
            information from the surrounding picture to reconstruct the obscured area. It does not merely place
            a blur over the words or crop away the bottom of the image.
          </p>
          <p>
            Reconstruction is an estimate, not a recovery of the original pixels. Moving faces, detailed
            patterns, and rapid cuts can leave visible artifacts. A practical remove cc from video workflow
            therefore starts with a short test clip: inspect the same motion before and after, then decide whether
            the repaired area is acceptable. For footage with other kinds of subtitle-style lettering, the
            video text removal workspace offers the same automatic and region-selection modes.
          </p>
        </div>
      </section>

      <section className="section section--alt">
        <h2 className="section__title">Prepare your file for better video caption removal</h2>
        <div className="caption-copy">
          <p>
            Before you remove caption from video, save an untouched source copy and check that you have permission
            to edit and share it. Use a representative segment first, especially if the caption crosses a face,
            patterned clothing, or a scene with fast camera movement. A clean, stable background is easier to
            reconstruct than a busy shot with fine detail continually changing beneath the letters. Avoid judging
            a result from a still frame alone: play several seconds to spot flicker, softened edges, or remnants
            that appear as the text changes position.
          </p>
          <p>
            If you want to remove auto caption from video, first determine whether the words were added by the
            playback platform or exported into the actual video. Turn off the platform's caption setting when
            possible; that preserves the original image and is usually the cleanest fix. When no separate track
            exists, video caption removal estimates the hidden pixels from visual context. The cc remover from video
            should be treated as a visual editing aid, not a way to retrieve exact original detail.
          </p>
          <p>
            The phrases remove cc from video, remove cc from video online, and remove caption from video describe
            the same broad goal, but the right method depends on the file. To remove auto caption from video,
            confirm first that the captions are actually embedded. If your goal is to remove cc from video,
            or remove caption from video, verify that the output preserves important facial and scene details.
            Keep the original frame dimensions when detail matters, and consider
            a smaller output only when speed or file size is more important. The result is re-encoded, so compare
            its sharpness and motion with the source before replacing your working copy.
          </p>
        </div>
      </section>

      <section className="section">
        <h2 className="section__title">How to remove captions from video without cropping</h2>
        <div className="caption-copy">
          <p>
            The best way to remove captions from video depends on how the text got there. If the words are a
            selectable subtitle or closed-caption track, turn that track off or remove it from the editing project.
            That operation changes the file's streams and leaves every picture pixel untouched. If the words remain
            after you disable every track, they are burned in. In that case a remove captions from video tool has to
            rebuild the small part of each frame that the letters covered. Knowing this difference before you upload
            prevents an unnecessary re-encode and gives you a more predictable result.
          </p>
          <p>
            Start with a short, representative section of the footage. Include the most difficult shot rather than
            choosing a quiet opening frame: a face crossing the caption band, a pan across a patterned wall, and a
            line that changes halfway through the sentence are useful tests. Save the untouched source separately,
            then compare the output at normal playback speed. A still image can look perfect while motion reveals a
            shimmer, a soft edge, or a brief remnant around a letter. Short tests also make it easier to adjust the
            selected region or output resolution before spending credits on the complete video.
          </p>
          <p>
            Automatic mode is a good starting point when captions move, fade, or change line. It follows
            subtitle-style lettering across frames and keeps the rest of the picture outside the repair area. Box
            select is useful when a clip contains several unrelated pieces of text and you only want to target one
            caption band. Draw the smallest box that covers the complete lettering, including its outline and shadow;
            a box that is too tight can leave a halo, while a box that is too large may alter nearby scene details.
            Review both modes on the same few seconds when you are unsure which one fits the shot.
          </p>
          <p>
            Reconstruction works from visual evidence around and between frames, not from a hidden copy of the
            original image. A plain wall, sky, or softly blurred background gives the model useful continuity. Fine
            repeated patterns, fast camera movement, transparent text, and a caption crossing hair or hands are more
            demanding because more of the underlying detail is unknown. The result can still be useful, but it should
            be treated as an edited version rather than a pixel-perfect recovery. Keep the source until you have
            watched the entire export and confirmed that no important detail was changed.
          </p>
        </div>
      </section>

      <section className="section section--alt">
        <h2 className="section__title">From upload to download in three steps</h2>
        <ol className="steps">
          <li className="step">
            <span className="step__number">1</span>
            <h3 className="step__title">Choose a clip</h3>
            <p>Select a supported video from your device. Pick automatic detection or draw a region around the text, and choose the original resolution or an available smaller output.</p>
          </li>
          <li className="step">
            <span className="step__number">2</span>
            <h3 className="step__title">Process the frames</h3>
            <p>The AI locates the targeted lettering and fills the affected pixels using visual context. Processing time varies with the length and resolution of the clip.</p>
          </li>
          <li className="step">
            <span className="step__number">3</span>
            <h3 className="step__title">Inspect and download</h3>
            <p>Play the result in your browser, then download the MP4 without an added watermark. The video is re-encoded, so frame rate and quality may change.</p>
          </li>
        </ol>
      </section>

      <section className="section">
        <h2 className="section__title">Where the detector works best</h2>
        <p className="section__lede">The model focuses on subtitle-style text, so placement and the background matter.</p>
        <div className="scope">
          <div className="scope__col scope__col--yes">
            <h3 className="scope__heading">Handled well</h3>
            <ul>
              <li>Dialogue lines across the lower or central picture</li>
              <li>Speaker labels and sound descriptions near dialogue</li>
              <li>Changing lines and styled words in the caption band</li>
              <li>Embedded translations in different writing systems</li>
            </ul>
          </div>
          <div className="scope__col scope__col--no">
            <h3 className="scope__heading">Usually left alone</h3>
            <ul>
              <li>Corner watermarks, channel logos, and platform badges</li>
              <li>Scrolling banners at the top edge of the picture</li>
              <li>Text belonging to the scene, such as signs, screens, and packaging</li>
              <li>Full-screen titles and end credits</li>
            </ul>
            <p className="scope__note">
              Automatic detection may miss difficult lettering or occasionally affect nearby text. Review the
              result, especially when important details lie close to the area being edited.
            </p>
          </div>
        </div>
      </section>

      <section className="section section--alt">
        <h2 className="section__title">Choosing between caption and subtitle removal</h2>
        <div className="caption-copy">
          <p>
            For a selectable subtitle track, try disabling it in your player or removing that track in an editor
            first. For subtitle-focused guidance, see <a href="/remove-subtitles-from-video">remove subtitles from
            video</a>. If the words are already part of the picture, this cc remover from video page handles
            embedded lettering. You can remove captions online here without installing a desktop editor.
          </p>
        </div>
      </section>

      <section className="section" id="faq">
        <h2 className="section__title">Questions about caption removal</h2>
        <div className="faq">
          {CAPTIONS_FAQ.map((item) => (
            <details className="faq__item" key={item.q}>
              <summary className="faq__question">{item.q}</summary>
              <p className="faq__answer">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="cta">
        <h2 className="cta__title">Ready to work on your clip?</h2>
        <p className="cta__text">Choose a video and review the result before downloading.</p>
        <a className="btn btn--primary btn--lg" href="#tool">Start with your video</a>
      </section>
    </>
  )
}
