import { Container } from "./styles";
import Header from "../../../components/Header";
import { useState, useEffect } from "react";
import Stack from "@mui/material/Stack";
import CircularProgress from "@mui/material/CircularProgress";
import MainFilter from "../../../components/MainFilter";
import PraiseNotFound from "../../../components/PraiseNotFound";
import ErrorDisplay from "../../../components/ErrorDisplay";
import PraiseCard from "../../../components/PraiseCard";
import { IoArrowUp } from "react-icons/io5";
import FilterAdmin from "../../../components/FilterAdmin";
import Snackbar from "@mui/material/Snackbar";
import Alert from "@mui/material/Alert";
import { API_URL } from "../../../config";

const PraisesListAdmin = () => {
  const [louvores, setLouvores] = useState([]);
  const [filteredLouvores, setFilteredLouvores] = useState([]);
  const [complexFilterApplied, setComplexFilterApplied] = useState(false);
  const [mainFilterApplied, setMainFilterApplied] = useState(false);

  const defaultCheckboxValue = {
    missingChords: false,
    missingLyrics: false,
    missingMusicSheet: false,
    missingGestures: false,
    orderPortuguese: false,
    missingChordsLyricsMusicSheet: false,
    orderCiasByPT: false,
    missingDriveLink: false,
    lyricsAsText: false,
    chordsAsText: false,
  };

  let [checkeds, setCheckeds] = useState(defaultCheckboxValue);

  const {
    missingChords,
    missingLyrics,
    missingMusicSheet,
    missingGestures,
    orderPortuguese,
    missingChordsLyricsMusicSheet,
    orderCiasByPT,
    missingDriveLink,
    lyricsAsText,
    chordsAsText,
  } = checkeds;

  const [servicePraises] = useState(() => {
    const praisesSelected = localStorage.getItem("servicePraisesList");
    if (praisesSelected) {
      return JSON.parse(praisesSelected);
    }
    return [];
  });

  const [displayError, setDisplayError] = useState(false);
  const [praiseNotFound, setPraiseNotFound] = useState(false);
  const url = `${API_URL}/SongBookMap`;

  const [openFilterAdmin, setOpenFilterAdmin] = useState(false);
  const handleOpenFilterAdmin = () => setOpenFilterAdmin(true);
  const handleCloseFilterAdmin = () => setOpenFilterAdmin(false);
  const [clearSearchSignal, setClearSearchSignal] = useState(0);

  const [openFilterSnackbar, setOpenFilterSnackbar] = useState(false);
  const handleCloseFilterSnackbar = (event, reason) => {
    if (reason === "clickaway") return;
    setOpenFilterSnackbar(false);
  };

  function naturalCompare(a, b) {
    let ax = [],
      bx = [];

    a.replace(/(\d+)|(\D+)/g, function (_, $1, $2) {
      ax.push([$1 || Infinity, $2 || ""]);
    });
    b.replace(/(\d+)|(\D+)/g, function (_, $1, $2) {
      bx.push([$1 || Infinity, $2 || ""]);
    });

    while (ax.length && bx.length) {
      var an = ax.shift();
      var bn = bx.shift();
      var nn = an[0] - bn[0] || an[1].localeCompare(bn[1]);
      if (nn) return nn;
    }

    return ax.length - bx.length;
  }

  useEffect(() => {
    localStorage.setItem("home", "adminHome");
    const savedPraiseId = localStorage.getItem("praiseIdClicked");
    if (savedPraiseId) {
      const praiseElement = document.getElementById(savedPraiseId);
      if (praiseElement) {
        // Rolagem com margem considerando o cabeçalho e o filtro principal
        const headerHeight =
          document.querySelector("header")?.offsetHeight || 0;
        const mainFilterHeight =
          document.querySelector(".search-container")?.offsetHeight || 0;

        window.scrollTo({
          top: praiseElement.offsetTop - headerHeight - (mainFilterHeight + 60),
          behavior: "smooth",
        });
        localStorage.removeItem("praiseIdClicked");
      }
    }
  }, [louvores]);

  useEffect(() => {
    if (complexFilterApplied) {
      setCheckeds(defaultCheckboxValue);
    }
    if (!complexFilterApplied && !mainFilterApplied) {
      fetch(url)
        .then((res) => res.json())
        .then((data) => {
          data.sort((a, b) => {
            if (orderPortuguese || orderCiasByPT) {
              return naturalCompare(
                a.portugueseSongBookNumber,
                b.portugueseSongBookNumber,
              );
            }
            return naturalCompare(
              a.englishSongBookNumber,
              b.englishSongBookNumber,
            );
          });
          setLouvores(data);
          let filteredEnSongWithNumber = data.filter(
            (praise) => praise.englishTitle && praise.englishSongBookNumber,
          );
          let filteredEnSongWithoutNumber = data.filter(
            (praise) => praise.englishTitle && !praise.englishSongBookNumber,
          );
          let sequenceEN = [
            ...filteredEnSongWithNumber,
            ...filteredEnSongWithoutNumber,
          ];
          let filteredPTSongWithNumber = data.filter(
            (praise) =>
              praise.portugueseTitle &&
              praise.portugueseSongBookNumber &&
              !praise.containsInCiasSongBook,
          );
          let filteredPTSongWithoutNumber = data.filter(
            (praise) =>
              praise.portugueseTitle &&
              !praise.portugueseSongBookNumber &&
              !praise.containsInCiasSongBook,
          );
          let sequencePT = [
            ...filteredPTSongWithNumber,
            ...filteredPTSongWithoutNumber,
          ];
          let filteredEnSongWithoutChords = sequenceEN.filter(
            (praise) => !praise.chords && !praise.linkChords,
          );
          let filteredEnSongWithoutLyrics = sequenceEN.filter(
            (praise) => !praise.lyrics && !praise.linkPdfLyrics,
          );
          let filteredEnSongWithoutMusicSheet = sequenceEN.filter(
            (praise) => !praise.linkSheetMusic,
          );
          let filteredMissingDriveLink = sequenceEN.filter(
            (praise) => !praise.linkDriveFolder,
          );
          let missingLyricsChordsAndMusicSheet = sequenceEN.filter(
            (praise) =>
              !praise.chords &&
              !praise.linkChords &&
              !praise.lyrics &&
              !praise.linkPdfLyrics &&
              !praise.linkSheetMusic,
          );
          let filteredEnSongWithoutGestures = sequenceEN.filter(
            (praise) => praise.containsInCiasSongBook && !praise.linkGestures,
          );
          let ciasOrderedByPTSongbook = data.filter(
            (praise) => praise.containsInCiasSongBook,
          );
          let filteredEnSongWithLyricsAsText = sequenceEN.filter(
            (praise) => praise.lyrics,
          );
          let filteredEnSongWithChordsAsText = sequenceEN.filter(
            (praise) => praise.chords,
          );

          if (missingChords) {
            setFilteredLouvores([...filteredEnSongWithoutChords]);
          } else if (missingLyrics) {
            setFilteredLouvores([...filteredEnSongWithoutLyrics]);
          } else if (missingMusicSheet) {
            setFilteredLouvores([...filteredEnSongWithoutMusicSheet]);
          } else if (missingGestures) {
            setFilteredLouvores([...filteredEnSongWithoutGestures]);
          } else if (missingChordsLyricsMusicSheet) {
            setFilteredLouvores([...missingLyricsChordsAndMusicSheet]);
          } else if (orderPortuguese) {
            setFilteredLouvores([...sequencePT]);
          } else if (orderCiasByPT) {
            setFilteredLouvores([...ciasOrderedByPTSongbook]);
          } else if (missingDriveLink) {
            setFilteredLouvores([...filteredMissingDriveLink]);
          } else if (lyricsAsText) {
            setFilteredLouvores([...filteredEnSongWithLyricsAsText]);
          } else if (chordsAsText) {
            setFilteredLouvores([...filteredEnSongWithChordsAsText]);
          } else {
            setFilteredLouvores([...sequenceEN]);
          }
        })
        .catch((err) => setDisplayError(true));
    }
    localStorage.setItem("servicePraisesList", JSON.stringify(servicePraises));
    // eslint-disable-next-line
  }, [
    complexFilterApplied,
    mainFilterApplied,
    servicePraises,
    missingChords,
    missingLyrics,
    missingMusicSheet,
    missingGestures,
    missingChordsLyricsMusicSheet,
    orderPortuguese,
    orderCiasByPT,
    missingDriveLink,
    lyricsAsText,
    chordsAsText,
  ]);

  const handleChangeCheckbox = (event) => {
    // limpa o campo de busca do MainFilter antes de aplicar o filtro
    // selecionado, evitando que um texto de busca antigo entre em conflito
    // com o filtro escolhido
    setClearSearchSignal((prev) => prev + 1);
    setCheckeds({
      missingChords: false,
      missingLyrics: false,
      missingMusicSheet: false,
      missingGestures: false,
      orderPortuguese: false,
      missingChordsLyricsMusicSheet: false,
      orderCiasByPT: false,
      missingDriveLink: false,
      lyricsAsText: false,
      chordsAsText: false,
      [event.target.name]: event.target.checked,
    });
    handleCloseFilterAdmin();
    if (event.target.checked) {
      setOpenFilterSnackbar(true);
    }
  };

  function setLastClickedPraise(praiseId) {
    localStorage.setItem("praiseIdClicked", praiseId);
  }

  function scrollToTopOfList() {
    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
    setLastClickedPraise(filteredLouvores[0].songBookMapId);
  }

  return (
    <Container>
      <Header />

      <div className="main-container">
        <MainFilter
          louvores={louvores}
          setPraiseNotFound={setPraiseNotFound}
          setFilteredLouvores={setFilteredLouvores}
          setComplexFilterApplied={setComplexFilterApplied}
          setMainFilterApplied={setMainFilterApplied}
          clearSearchSignal={clearSearchSignal}
        />

        <div className="box">
          {displayError && <ErrorDisplay />}

          {!displayError && (
            <>
              {praiseNotFound && <PraiseNotFound />}

              {filteredLouvores.length < 1 &&
              displayError === false &&
              praiseNotFound === false ? (
                <div className="progress-container">
                  <Stack
                    sx={{ color: "var(--color-dark-gray)" }}
                    spacing={2}
                    direction="row"
                  >
                    <CircularProgress color="inherit" />
                  </Stack>
                </div>
              ) : (
                <>
                  <div className="filter-admin-button-container">
                    <button
                      onClick={handleOpenFilterAdmin}
                      className="filter-admin-button"
                    >
                      Extra Admin Filters
                    </button>
                  </div>

                  <div className="praises-container">
                    {filteredLouvores.map((louvor, i) => (
                      <div key={i} id={louvor.songBookMapId}>
                        <PraiseCard
                          praise={louvor}
                          servicePraises={servicePraises}
                          hasEditButton={true}
                          setLastClickedPraise={setLastClickedPraise}
                        />
                        <hr />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
      <button className="scroll-to-top" onClick={() => scrollToTopOfList()}>
        <IoArrowUp color={"var(--color-dark-gray-2)"} size={22} />
      </button>

      <FilterAdmin
        open={openFilterAdmin}
        handleClose={handleCloseFilterAdmin}
        checkeds={checkeds}
        handleChangeCheckbox={handleChangeCheckbox}
      />

      <Snackbar
        open={openFilterSnackbar}
        autoHideDuration={2000}
        onClose={handleCloseFilterSnackbar}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          onClose={handleCloseFilterSnackbar}
          severity="success"
          sx={{ width: "100%" }}
        >
          Extra Admin Filter applied!
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default PraisesListAdmin;
