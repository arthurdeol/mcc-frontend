import ShareLinkModal from "../ShareLinkModal";
import { SITE_URL } from "../../config";

export default function ShareListLinkModal({
  openModal,
  onCloseModal,
  listIdToShare,
  servicePraises = [],
}) {
  const link = `${SITE_URL}/shared-praises-list/${listIdToShare}`;

  const praisesListWhatsapp = servicePraises.map(
    ({
      englishTitle,
      englishSongBookNumber,
      portugueseTitle,
      portugueseSongBookNumber,
      containsInCiasSongBook,
    }) => {
      let message = "";
      if (englishTitle) {
        if (englishSongBookNumber) {
          message = `${englishSongBookNumber + " - " + englishTitle}`;
        } else {
          message = englishTitle;
        }
      } else {
        if (portugueseSongBookNumber) {
          message = `${portugueseSongBookNumber + " - " + portugueseTitle}`;
        } else {
          message = portugueseTitle;
        }
      }
      if (containsInCiasSongBook) message = `(CIA's) ${message}`;
      return message;
    }
  );

  return (
    <ShareLinkModal
      openModal={openModal}
      onCloseModal={onCloseModal}
      heading="Share the list via this link:"
      link={link}
      whatsAppText={`${praisesListWhatsapp.join("\n")}\n\n${link}`}
    />
  );
}
