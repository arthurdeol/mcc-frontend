import { useEffect, useState } from "react";
import { ContainerSentList } from "./styles";
import { useParams } from "react-router-dom";
import api from "../../services/api";
import Header from "../../components/Header";
import PraiseCard from "../../components/PraiseCard";
import { prefetchSongs } from "../../services/songCache";
import { loadSharedList, saveSharedList } from "../../services/sharedListCache";
import { listDateLabel } from "../../services/listDate";
import { rememberSharedList } from "../../services/sharedListLink";
import ErrorDisplay from "../../components/ErrorDisplay";
import CommentModal from "../../components/CommentModal";

export default function DisplaySentServiceList() {
  const url = "/SongBookMapList";
  const { id } = useParams();
  const [list, setList] = useState({});
  const [praises, setPraises] = useState([]);
  const [displayError, setDisplayError] = useState(false);

  const [openCommentModal, setOpenCommentModal] = useState(false);
  const handleOpenComment = () => setOpenCommentModal(true);
  const handleCloseComment = () => setOpenCommentModal(false);

  useEffect(() => {
    function showList(listData) {
      setList(listData);
      setPraises(listData.songs || []);
      setDisplayError(false);
      localStorage.setItem("sentServiceListId", id);
      rememberSharedList(id, listData);
    }

    // Cache no aparelho (IndexedDB): mostra a lista salva na hora e, ao mesmo tempo,
    // busca a lista na API. Sem internet, a lista salva continua funcionando.
    let cancelled = false;
    let cachedList = null;
    let freshShown = false;

    const cacheRead = loadSharedList(id).then((cached) => {
      if (cached && !cancelled && !freshShown) {
        cachedList = cached;
        showList(cached);
      }
    });

    api
      .get(url + "/" + id)
      .then((res) => {
        const listData = res.data;
        saveSharedList(id, listData);
        // Baixa antes (em segundo plano) os louvores da lista, para funcionarem sem internet.
        prefetchSongs(
          (listData.songs || []).map((item) => item.song?.songBookMapId)
        );
        if (cancelled) return;
        if (!cachedList) {
          freshShown = true;
          showList(listData);
        } else if (JSON.stringify(listData) !== JSON.stringify(cachedList)) {
          showList(listData);
        }
      })
      .catch((err) => {
        // Sem internet: se havia lista salva, ela já está na tela; senão, mostra o erro
        // em vez de uma página em branco.
        cacheRead.then(() => {
          if (!cachedList && !cancelled) {
            console.error("Erro ao buscar a lista:", err);
            setDisplayError(true);
          }
        });
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line
  }, [id]);

  const newListDate = listDateLabel(list.listDate);

  return (
    <ContainerSentList>
      <Header />

      <div className="list-container">
        {displayError && <ErrorDisplay />}
        <div
          className="box-list"
          style={displayError ? { display: "none" } : undefined}
        >
          <div className="title-container">
            <div className="date-container">
              {list.church && <h1>{list.church + " -"}&nbsp;</h1>}
              <h1>{newListDate}</h1>
            </div>
            {list.comment && (
              <p onClick={handleOpenComment} className="comment">
                "{list.comment}"
              </p>
            )}
            {list.userName && (
              <p className="sent-by">Sent by: {list.userName}</p>
            )}
          </div>
          <div className="praises-container">
            {praises.map((praise, i) => (
              <div className="praise-container" key={i}>
                <div className="praise-sequence">{i + 1}</div>
                <PraiseCard praise={praise.song} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <CommentModal
        openModal={openCommentModal}
        onCloseModal={handleCloseComment}
        comment={list.comment}
      />
    </ContainerSentList>
  );
}

// TODO: code for start service LISTS page
// import { useEffect, useState } from "react";
// import { Container } from "./styles";
// import api from "../../services/api";
// import Header from "../../components/Header";

// export default function DisplaySentServiceList() {
//   const url = "https://mccapi.up.railway.app/SongBookMapList";
//   const [lists, setLists] = useState([]);

//   useEffect(() => {
//     api.get(url).then((res) => {
//       const listsData = res.data;
//       setLists(listsData);
//     });
//   }, []);

//   console.log(lists);
//   return (
//     <Container>
//       <Header />

//       <div className="lists-container">
//         <div className="box">
//           {lists.map((list, i) => (
//             <div>
//               <div>{list.church}</div>
//               <div>{list.listDate}</div>
//               <div>{list.userName}</div>
//               <div>{list.comment}</div>
//             </div>
//           ))}
//         </div>
//       </div>
//     </Container>
//   );
// }
