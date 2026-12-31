import React, { useState, useEffect } from "react";
import { ContainerPraise } from "./styles";
import Header from "../../components/Header";
import Stack from "@mui/material/Stack";
import CircularProgress from "@mui/material/CircularProgress";
import { useNavigate, useParams } from "react-router-dom";
import { HiArrowCircleRight, HiArrowCircleLeft } from "react-icons/hi";
import { FiPlus, FiMinus, FiColumns } from "react-icons/fi";
import { LuListEnd } from "react-icons/lu";
import { getSongFile, loadSong, saveSong } from "../../services/songCache";
import { loadSongFromTexts } from "../../services/songTextsCache";
import { isInstalledApp } from "../../services/installedApp";
import { useKeepAwakeInApp } from "../../services/nativeApp";
import ErrorDisplay from "../../components/ErrorDisplay";
import SharePraiseButton from "../../components/SharePraiseButton";
import { API_URL } from "../../config";

export default function Praise() {
  const navigate = useNavigate();
  const { id, file } = useParams();
  const [louvor, setLouvor] = useState("");
  // Files (sheet music, gestures...) of the open tab, and their image urls once loaded.
  const [activeFiles, setActiveFiles] = useState(null);
  const [fileArray, setFileArray] = useState([]);
  const [filesLoading, setFilesLoading] = useState(false);
  const [filesError, setFilesError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [displayLyrics, setDisplayLyrics] = useState(false);
  const [displayChords, setDisplayChords] = useState(false);
  const [displayFilesSVGFlag, setDisplayFilesSVGFlag] = useState(false);
  const [praiseKeyChord, setPraiseKeyChord] = useState(null);
  const [currentKey, setCurrentKey] = useState("");
  const takeSentServiceListId = localStorage.getItem("sentServiceListId");
  const navPath = window.location.pathname?.toString();
  const isPathPraise = navPath.indexOf("/praise/") !== -1;
  const [praiseChordsFirstPart, setPraiseChordsFirstPart] = useState("");
  const [praiseChordsSecondPart, setPraiseChordsSecondPart] = useState("");
  const [praiseLyricsFirstPart, setPraiseLyricsFirstPart] = useState("");
  const [praiseLyricsSecondPart, setPraiseLyricsSecondPart] = useState("");
  const [splitTextLyrics, setSplitTextLyrics] = useState(false);
  const [splitTextChords, setSplitTextChords] = useState(false);
  const [constainsBreakLyrics, setContainsBreakLyrics] = useState(false);
  const [constainsBreakChords, setContainsBreakChords] = useState(false);

  useEffect(() => {
    // Mostra o louvor na tela (textos de letra/cifra, tom).
    function showSong(louvorData) {
      const keyWithouScale = louvorData.chordsKey;

      setLouvor(louvorData);

      if (louvorData.chords) {
        const textChords = louvorData.chords;
        const textChordsDevided = textChords.split("[break]");

        if (textChordsDevided.length > 1) {
          setPraiseChordsFirstPart(textChordsDevided[0]);
          setPraiseChordsSecondPart(textChordsDevided[1]);
          setContainsBreakChords(true);
        } else {
          setPraiseChordsFirstPart(textChordsDevided[0]);
          setPraiseChordsSecondPart("");
        }
      }

      if (louvorData.lyrics) {
        const textLyrics = louvorData.lyrics;
        const textLyricsDevided = textLyrics.split("[break]");

        if (textLyricsDevided.length > 1) {
          setPraiseLyricsFirstPart(textLyricsDevided[0]);
          setPraiseLyricsSecondPart(textLyricsDevided[1]);
          setContainsBreakLyrics(true);
        } else {
          setPraiseLyricsFirstPart(textLyricsDevided[0]);
          setPraiseLyricsSecondPart("");
        }
      }

      if (louvorData.chordsKey) {
        setCurrentKey(louvorData.chordsKey.replace(/m$/, ""));
        setPraiseKeyChord(keyWithouScale.replace(/m$/, ""));
      }

      if (!louvorData) {
        console.log("Praise not found");
      }
      setLoading(false);
    }

    // Cache no aparelho (IndexedDB): mostra o louvor salvo na hora e, ao mesmo tempo,
    // busca o louvor na API. Se mudou, atualiza a tela e a cópia salva.
    let cancelled = false; // trocou de louvor antes de terminar
    setLoadError(false); // erro de um louvor anterior (ex.: botões de próximo/anterior)
    let cachedSong = null;
    let freshShown = false;

    const cacheRead = loadSong(id).then((cached) => {
      if (cached && !cancelled && !freshShown) {
        cachedSong = cached;
        showSong(cached);
      }
    });

    // Sem o conteúdo dos arquivos: cada arquivo é baixado só quando a aba dele é aberta.
    fetch(`${API_URL}/SongBookMap/${id}/Details`)
      .then((response) => {
        if (!response.ok) throw new Error(`Fetch failed: ${response.status}`);
        return response.json();
      })
      .then((fresh) => {
        saveSong(id, fresh);
        if (cancelled) return;
        if (!cachedSong) {
          freshShown = true;
          showSong(fresh);
        } else if (JSON.stringify(fresh) !== JSON.stringify(cachedSong)) {
          showSong(fresh);
        }
      })
      .catch((err) => {
        // Sem internet ou API fora do ar: se havia cópia salva, ela já está na tela.
        // Senão, monta o louvor com a lista e os textos guardados no aparelho (só texto);
        // sem isso, mostra a mensagem de erro em vez de carregar para sempre.
        cacheRead.then(async () => {
          if (cachedSong || cancelled) return;
          const fromTexts = await loadSongFromTexts(id);
          if (cancelled) return;
          if (fromTexts) {
            showSong(fromTexts);
            return;
          }
          console.error("Erro ao buscar louvor:", err);
          setLoadError(true);
          setLoading(false);
        });
      });

    return () => {
      cancelled = true;
    };
    // Baixa o louvor só quando muda o louvor (id). Trocar de aba (file) não baixa de novo.
    // eslint-disable-next-line
  }, [id]);

  // Arquivos da aba aberta: do aparelho se já foram baixados, senão da API (e salvos).
  useEffect(() => {
    if (!activeFiles) return;
    let cancelled = false;
    const objectUrls = [];
    setFilesError(false);
    setFilesLoading(true);

    Promise.allSettled(
      activeFiles.map(async (file) => {
        // Louvor salvo antes desta versão: o arquivo veio junto (base64).
        if (file.document) return setUrl(file);
        const blob = await getSongFile(id, file);
        const url = URL.createObjectURL(blob);
        if (cancelled) URL.revokeObjectURL(url);
        else objectUrls.push(url);
        return url;
      })
    ).then((results) => {
      if (cancelled) return;
      const urls = results
        .filter((r) => r.status === "fulfilled")
        .map((r) => r.value);
      setFileArray(urls);
      setFilesError(urls.length < results.length);
      setFilesLoading(false);
    });

    return () => {
      cancelled = true;
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
    // eslint-disable-next-line
  }, [activeFiles]);

  // Troca de aba (letra/cifra/partitura...) usando o louvor que já está carregado.
  useEffect(() => {
    if (louvor) {
      setActiveTab(file, louvor);
    }
    // eslint-disable-next-line
  }, [file, louvor]);

  const NOTES = [
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B",
  ];

  const FLAT_TO_SHARP = {
    Db: "C#",
    Eb: "D#",
    Fb: "E",
    Gb: "F#",
    Ab: "G#",
    Bb: "A#",
    Cb: "B",
  };

  const SHARP_TO_FLAT = {
    "C#": "Db",
    "D#": "Eb",
    E: "Fb",
    "F#": "Gb",
    "G#": "Ab",
    "A#": "Bb",
    B: "Cb",
  };

  function normalizeToFlats(chord) {
    const SHARP_TO_FLAT = {
      "A#": "Bb",
      "D#": "Eb",
    };

    const match = chord.match(/^([A-Ga-g#b]+)(.*)$/);
    if (!match) return chord;

    let [, root, suffix] = match;

    if (SHARP_TO_FLAT[root]) {
      root = SHARP_TO_FLAT[root];
    }

    return root + suffix;
  }

  function transposeChord(chord, steps) {
    const match = chord.match(/^([A-Ga-g#b]+)(.*)$/);
    if (!match) return chord;

    let [, root, suffix] = match;

    root = FLAT_TO_SHARP[root] || root;

    const rootIndex = NOTES.indexOf(root);
    if (rootIndex === -1) return chord;

    const newIndex = (rootIndex + steps + NOTES.length) % NOTES.length;
    let newRoot = NOTES[newIndex];

    if (Object.keys(FLAT_TO_SHARP).includes(root)) {
      newRoot = SHARP_TO_FLAT[newRoot] || newRoot;
    }

    return newRoot + suffix;
  }

  function transposeTextChords(text, steps) {
    // const CHORD_REGEX =
    //   /\[([A-G][#b]?(?:m|M|maj7|7|9|11|13|sus4|sus2|dim|aug|add9|6|°|°7|m7|m9|m11|m13|7#9|7b9|7#5|7b5|9#11|13b9|13#11|6\/9)?(?:\(\d+\))?(?:\/[A-G][#b]?)?)\]/g;
    const CHORD_REGEX = /\[([A-G][#b]?[a-zA-Z0-9#/°()+]*)\]/g;

    return text.replace(CHORD_REGEX, (match, chord) => {
      let transposedChord;

      if (chord.includes("/")) {
        const [base, bass] = chord.split("/");
        transposedChord = `${transposeChord(base, steps)}/${transposeChord(
          bass,
          steps
        )}`;
      } else {
        transposedChord = transposeChord(chord, steps);
      }

      return `[${normalizeToFlats(transposedChord)}]`;
    });
  }

  function changeKey(steps) {
    const currentIndex = NOTES.indexOf(currentKey);
    if (currentIndex === -1) return;

    const newIndex = (currentIndex + steps + NOTES.length) % NOTES.length;
    setCurrentKey(NOTES[newIndex]);
  }

  function getTransposeSteps(fromKey, toKey) {
    const fromIndex = NOTES.indexOf(fromKey);
    const toIndex = NOTES.indexOf(toKey);
    if (fromIndex === -1 || toIndex === -1) return 0;
    return toIndex - fromIndex;
  }

  const transposedChords = (text) => {
    if (!text) text = louvor.chords;
    const steps = getTransposeSteps(praiseKeyChord, currentKey);
    return steps !== 0 ? transposeTextChords(text, steps) : text;
  };

  const processChords = (text) => {
    if (!text) return [];

    const lines = text.split("\n");
    const elements = [];
    let group = null;
    let groupClass = "";

    lines.forEach((line, index) => {
      if (!line.trim()) return; // Ignora linhas em branco

      // Remove as tags [ . ] e [ @ ] do texto, mas preserva o formato de grupos
      const originalLine = line;
      line = line.replace(/\[\..*?\]/g, "").replace(/\[@\]/g, "");

      // const regex =
      //   /\[([A-G][#b]?(?:m|M|maj7|7|9|11|13|sus2|sus4|dim|aug|add9|6|°|°7|m7|m9|m11|m13|7#9|7b9|7#5|7b5|9#11|13b9|13#11|6\/9)?(?:\(\d+\))?(?:\/[A-G][#b]?)?)\]/g;
      const regex = /\[([A-G][#b]?[a-zA-Z0-9#/°()+]*)\]/g;

      // Extrai acordes da linha e gera a linha de texto sem acordes
      const chordPositions = [];
      let match;
      while ((match = regex.exec(line)) !== null) {
        chordPositions.push({ chord: match[1], index: match.index });
      }

      let plainTextLine = line.replace(regex, ""); // Texto sem acordes
      const chordLine = Array(plainTextLine.length).fill(" ");

      chordPositions.forEach(({ chord, index }) => {
        let adjustedIndex =
          index -
          (line.substring(0, index).match(/\[.*?\]/g) || []).join("").length;
        if (adjustedIndex < 0) adjustedIndex = 0;
        chordLine.splice(adjustedIndex, chord.length, ...chord.split(""));
      });

      const chordLineString = chordLine.join("").trimEnd();

      // Verifica e controla grupos [.N] e [@]
      const groupMatch = originalLine.match(/^\[\.(\d+)\]/);
      const showNumberOfRepetition = /\[@\]/.test(originalLine);

      if (groupMatch) {
        if (group) {
          elements.push(
            <div
              key={`group-${index}`}
              className={groupClass}
              style={{
                borderRight: "1.5px solid #3a3a3a",
                paddingRight: "1rem",
                position: "relative",
              }}
            >
              {group}
            </div>
          );
        }
        group = [];
        groupClass = `group-${groupMatch[1]}`;
        line = line.replace(/^\[\.(\d+)\]/, "");
        if (showNumberOfRepetition) {
          group.push(
            <span
              key={`repeat-${index}-${Math.random()}`}
              className={
                splitTextChords
                  ? "repetitions-number-chords"
                  : "repetitions-number-chords-not-splitted"
              }
            >
              {groupMatch[1]}x
            </span>
          );
        }
      } else if (group) {
        elements.push(
          <div
            key={`group-final-${index}-${Math.random()}`}
            className={groupClass}
            style={{
              borderRight: "1.5px solid #3a3a3a",
              paddingRight: "1rem",
              position: "relative",
            }}
          >
            {group}
          </div>
        );
        group = null;
        groupClass = "";
      }

      const specialTags = {
        "[intro]": { label: "Intro:", color: "red", bold: true },
        "[instrumental]": { label: "Instr:", color: "red", bold: true },
        "[chorus]": {
          label: `Chorus: ${line.replace(/\[\/?chorus\]/g, "")}`,
          color: "black",
          bold: true,
        },
        "[final]": { label: "Final:", color: "black", bold: true },
      };

      for (const tag in specialTags) {
        if (originalLine.includes(tag)) {
          const { label, color, bold } = specialTags[tag];
          const content = originalLine.replace(
            new RegExp(`\\[/?${tag.replace(/[[]]/g, "")}\\]`, "g"),
            ""
          );

          const chordsWithBrackets = (content.match(regex) || [])
            .map((chord) => chord.replace(/\[|\]/g, "")) // Remove os colchetes
            .join(" ");

          const element = (
            <div key={index} style={{ color }}>
              <span
                style={{
                  color: "black",
                  fontWeight: bold ? "bold" : "normal",
                  marginRight: "5px",
                  fontStyle: "italic",
                }}
              >
                {label}
              </span>
              <span
                style={{
                  color: "red",
                  fontWeight: "normal",
                }}
              >
                {chordsWithBrackets}
              </span>
            </div>
          );

          group ? group.push(element) : elements.push(element);
          return;
        }
      }

      if (originalLine.includes("[repeat")) {
        const repeatCount = originalLine.match(/\[repeat (\d+)x\]/)?.[1] || "?";
        const element = (
          <div
            key={index}
            style={{
              fontWeight: "bold",
              fontStyle: "italic",
            }}
          >
            Repeat {repeatCount}x:
          </div>
        );
        group ? group.push(element) : elements.push(element);
        return;
      }

      if (originalLine.includes("[%%]")) {
        const element = (
          <div
            key={index}
            className={
              splitTextChords
                ? "space-blanck-chords-splitted"
                : "space-blanck-chords"
            }
          >
            &nbsp;
          </div>
        );
        group ? group.push(element) : elements.push(element);
        return;
      }

      // Remover as tags especiais do texto, mas manter grupos e margin-right
      line = line.replace(/\[\..*\]/g, "").replace(/\[@\]/g, "");

      const chordElement = (
        <pre
          key={`chords-${index}`}
          style={{
            whiteSpace: "pre",
            color: "red",
            margin: 0,
            paddingBottom: "2px",
          }}
        >
          {chordLineString}
        </pre>
      );

      const textElement = (
        <pre
          key={`lyrics-${index}`}
          style={{
            whiteSpace: "pre",
            color: "black",
            margin: 0,
            paddingBottom: "5px",
            display: "flex",
            alignItems: "center",
          }}
        >
          {originalLine.includes("[arrowR]") && (
            <HiArrowCircleRight color="red" style={{ marginRight: "2px" }} />
          )}
          {originalLine.includes("[b]") ? (
            <b>
              {plainTextLine
                .replace(/\[arrow[L|R]\]/g, "")
                .replace(/\[b\]/g, "")}
            </b>
          ) : originalLine.includes("[M]") ? (
            <>
              <b>M:</b>
              {plainTextLine.replace(/\[M\]/g, "")}
            </>
          ) : originalLine.includes("[W]") ? (
            <>
              <b>W:</b>
              {plainTextLine.replace(/\[W\]/g, "")}
            </>
          ) : (
            plainTextLine.replace(/\[arrow[L|R]\]/g, "")
          )}
          {originalLine.includes("[arrowL]") && (
            <HiArrowCircleLeft color="red" style={{ marginLeft: "2px" }} />
          )}
        </pre>
      );

      if (group) {
        group.push(chordElement, textElement);
      } else {
        elements.push(chordElement, textElement);
      }
    });

    if (group) {
      elements.push(
        <div
          key={`special-${Math.random()}`}
          className={groupClass}
          style={{
            borderRight: "1.5px solid #3a3a3a",
            paddingRight: "1rem",
            position: "relative",
          }}
        >
          {group}
        </div>
      );
    }

    return elements;
  };

  const processLyrics = (text) => {
    const lines = text.split("\n"); // Divide o texto em linhas
    const elements = [];
    let group = null;
    let groupClass = "";

    lines.forEach((line, index) => {
      // Verifica se a linha começa com [.N] para iniciar um grupo
      const groupMatch = line.match(/^\[\.(\d+)\]/);
      const showNumberOfRepetition = /\[@\]/.test(line);

      if (groupMatch) {
        if (group) {
          elements.push(
            <div
              key={`group-${index}`}
              className={groupClass}
              style={{
                borderRight: "1.5px solid #3a3a3a",
                paddingRight: "1rem",
                position: "relative",
              }}
            >
              {group}
            </div>
          );
        }
        group = [];
        groupClass = `group-${groupMatch[1]}`;
        line = line.replace(/^\[\.(\d+)\]/, "");
        line = line.replace(/\[@\]/g, "");

        if (showNumberOfRepetition) {
          group.push(
            <span
              key={`repeat-${index}`}
              className={
                splitTextLyrics
                  ? "repetitions-number"
                  : "repetitions-number-not-splitted"
              }
            >
              {groupMatch[1]}x
            </span>
          );
        }
      } else if (group) {
        elements.push(
          <div
            key={`group-${index}`}
            className={groupClass}
            style={{
              borderRight: "1.5px solid #3a3a3a",
              paddingRight: "1rem",
              position: "relative",
            }}
          >
            {group}
          </div>
        );
        group = null;
        groupClass = "";
      }

      // Mapeia tags especiais para estilos específicos
      const specialTags = {
        "[intro]": { label: "Intro:", color: "red", bold: true },
        "[instrumental]": {
          label: "Instrumental",
          color: "black",
          bold: true,
        },
        "[chorus]": {
          label: `Chorus: ${line.replace(/\[\/?chorus\]/g, "")}`,
          color: "black",
          bold: true,
        },
        "[final]": { label: "Final:", color: "black", bold: true },
        "[b]": {
          label: line.replace(/\[b\]/g, ""),
          color: "black",
          bold: true,
        },
        "[M]": {
          label: `M:`,
          color: "black",
          bold: true,
          italic: false,
          content: line.replace(/\[M\]/g, ""),
        },
        "[W]": {
          label: `W:`,
          color: "black",
          bold: true,
          italic: false,
          content: line.replace(/\[W\]/g, ""),
        },
      };

      for (const tag in specialTags) {
        if (line.includes(tag)) {
          const { label, color, bold, italic, content } = specialTags[tag];
          const element = (
            <div key={index} style={{ color }}>
              <span
                style={{
                  fontWeight: bold ? "bold" : "normal",
                  fontFamily: "arial",
                  fontStyle: italic ? "italic" : "normal",
                }}
              >
                {label}
              </span>
              <span
                style={{
                  fontWeight: "normal",
                  fontFamily: "arial",
                  fontStyle: "normal",
                }}
              >
                {content}
              </span>
            </div>
          );
          group ? group.push(element) : elements.push(element);
          return;
        }
      }

      // Tratamento específico para repetições
      if (line.includes("[repeat")) {
        const repeatCount = line.match(/\[repeat (\d+)x\]/)?.[1] || "?";
        const element = (
          <div key={index} style={{ fontWeight: "bold", fontFamily: "arial" }}>
            Repeat {repeatCount}x:
          </div>
        );
        group ? group.push(element) : elements.push(element);
        return;
      }

      // Tratamento para marcação de espaço
      if (line.includes("[%%]")) {
        const element = (
          <div key={index} style={{ width: "100%", height: "1.5rem" }}>
            &nbsp;
          </div>
        );
        group ? group.push(element) : elements.push(element);
        return;
      }

      // Adiciona a linha de texto ao array de elementos
      const textElement = (
        <div
          key={`lyrics-${index}`}
          style={{
            whiteSpace: "pre",
            color: "black",
            fontFamily: "arial",
            fontWeight: "normal",
            paddingBottom: "5px",
          }}
        >
          {line}
        </div>
      );

      if (group) {
        group.push(textElement);
      } else {
        elements.push(textElement);
      }
    });

    // Se houver um grupo aberto no final, adiciona ele aos elementos
    if (group) {
      elements.push(
        <div
          key={`special-${Math.random()}`}
          className={groupClass}
          style={{
            borderRight: "1.5px solid #3a3a3a",
            paddingRight: "1rem",
            position: "relative",
          }}
        >
          {group}
        </div>
      );
    }

    return elements;
  };

  const [isNavigating, setIsNavigating] = useState(false);

  function setActiveTab(file, louvor) {
    if (isNavigating) return;

    setIsNavigating(true);

    const fileMap = {
      lyrics: louvor.lyricsPdf,
      chords: louvor.chordsPdf,
      musicSheet: louvor.sheetMusicPdf,
      audio: louvor.audioFile,
      gestures: louvor.gesturesFile,
    };

    setDisplayLyrics(file === "lyrics");
    setDisplayChords(file === "chords");

    const shouldDisplay = {
      musicSheet: true,
      gestures: true,
      lyrics: !louvor.flagLyrics,
      chords: !louvor.flagChords,
    };

    // Louvor marcado para mostrar texto: os arquivos (escondidos) nem são baixados.
    if (fileMap[file]) {
      setActiveFiles(shouldDisplay[file] ? fileMap[file] : []);
    }

    setDisplayFilesSVGFlag(shouldDisplay[file] ?? false);

    if (window.location.pathname !== `/praise/${id}/${file}`) {
      navigate(`/praise/${id}/${file}`);
    }

    setTimeout(() => setIsNavigating(false), 500);
  }

  useKeepAwakeInApp();
  const inApp = isInstalledApp(); // a browser already has the link in its address bar
  const canSplit =
    !displayFilesSVGFlag &&
    ((displayLyrics && constainsBreakLyrics) || (displayChords && constainsBreakChords));

  function setUrl(file) {
    return `data:${file.document.contentType};base64,${file.document.file}`;
  }

  return (
    <ContainerPraise>
      <Header louvor={louvor} setActiveTab={setActiveTab} />
      {loading ? (
        <div className="progress-container">
          <Stack
            sx={{ color: "var(--color-dark-gray)" }}
            spacing={2}
            direction="row"
          >
            <CircularProgress color="inherit" />
          </Stack>
        </div>
      ) : loadError ? (
        <ErrorDisplay />
      ) : (
        <div className={`file-container ${inApp ? "with-share-button" : ""}`}>
          {inApp && (
            <SharePraiseButton
              id={id}
              tab={file}
              buttonsBeside={[canSplit, takeSentServiceListId].filter(Boolean).length}
            />
          )}
          <div className="top-right-buttons">
            {/* -------------- BUTTON TO SPLIT THE PRAISE ------------------------*/}
            {displayLyrics && constainsBreakLyrics && !displayFilesSVGFlag && (
              <div
                className="button-to-split"
                onClick={() => setSplitTextLyrics(!splitTextLyrics)}
              >
                <FiColumns size={20} color="var(--color-black)" />
              </div>
            )}
            {displayChords && constainsBreakChords && !displayFilesSVGFlag && (
              <div
                className="button-to-split"
                onClick={() => setSplitTextChords(!splitTextChords)}
              >
                <FiColumns size={20} color="var(--color-black)" />
              </div>
            )}

            {/* ----------------Return to Service List------------------ */}
            {localStorage.getItem("sentServiceListId") && isPathPraise && (
              <div
                className="button-to-service-list"
                onClick={() =>
                  navigate(`/shared-praises-list/${takeSentServiceListId}`)
                }
              >
                <LuListEnd size={20} color="var(--color-black)" />
              </div>
            )}
          </div>
          {/* --------------------CHANGE CHORD KEY--------------------------------*/}
          {displayChords && louvor.chordsKey && !displayFilesSVGFlag && (
            <div className="chord-key-container">
              <button
                className="button-change-key"
                style={{ marginRight: "15px" }}
                onClick={() => changeKey(-1)}
              >
                <FiMinus />
              </button>
              <p
                style={{
                  color: "red",
                  textAlign: "center",
                }}
              >
                <strong>
                  {louvor.chordsKey.includes("m")
                    ? currentKey + "m"
                    : currentKey}
                </strong>
              </p>

              <button
                className="button-change-key"
                style={{ marginLeft: "15px" }}
                onClick={() => changeKey(1)}
              >
                <FiPlus />
              </button>
            </div>
          )}

          {/* -------------------------- File SVG ------------------------------ */}
          {/* Louvor montado só com os textos guardados (sem internet): sem arquivos. */}
          {displayFilesSVGFlag && louvor.textsOnly && <ErrorDisplay />}
          {displayFilesSVGFlag && !louvor.textsOnly && (
            <div className="file-content">
              {filesLoading ? (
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
                fileArray.map((url, i) => (
                  <img key={i} src={url} alt="praiseImg" className="file" />
                ))
              )}
              {!filesLoading && filesError && <ErrorDisplay />}
            </div>
          )}

          {/* -------------------------- Praise in Text ------------------------------ */}
          {!displayFilesSVGFlag && (
            <div className="praise-container">
              <div
                className={`praise-main ${
                  displayLyrics ? "large-text" : "small-text"
                }`}
              >
                {louvor.lyrics && displayLyrics && (
                  <>
                    {louvor.englishTitle.includes("(") ? (
                      <>
                        <h1
                          className={
                            splitTextLyrics
                              ? "lyrics-praise-title"
                              : "lyrics-praise-title-not-splitted"
                          }
                        >
                          {louvor.englishSongBookNumber
                            ? louvor.englishSongBookNumber + " - "
                            : ""}
                          {louvor.englishTitle.split("(")[0].trim()}
                        </h1>
                        <h2
                          className={
                            splitTextLyrics
                              ? "lyrics-praise-title"
                              : "lyrics-praise-title-not-splitted"
                          }
                        >
                          {"(" + louvor.englishTitle.split("(")[1].trim()}
                        </h2>
                      </>
                    ) : (
                      <h1
                        className={
                          splitTextLyrics
                            ? "lyrics-praise-title"
                            : "lyrics-praise-title-not-splitted"
                        }
                      >
                        {louvor.englishSongBookNumber
                          ? louvor.englishSongBookNumber + " - "
                          : ""}
                        {louvor.englishTitle}
                      </h1>
                    )}
                    {louvor.portugueseTitle && (
                      <h3
                        className={
                          splitTextLyrics
                            ? "lyrics-praise-title-portuguese"
                            : "lyrics-praise-title-portuguese-not-splitted"
                        }
                      >
                        {louvor.portugueseSongBookNumber
                          ? louvor.portugueseSongBookNumber + " - "
                          : ""}
                        {louvor.portugueseTitle}
                      </h3>
                    )}

                    <div
                      className={
                        splitTextLyrics ? "praise-lines-container" : ""
                      }
                    >
                      <div className="praise-lines-lyrics">
                        {processLyrics(praiseLyricsFirstPart)}
                      </div>
                      {constainsBreakLyrics && (
                        <div className="praise-lines-lyrics">
                          {processLyrics(praiseLyricsSecondPart)}
                        </div>
                      )}
                    </div>
                  </>
                )}

                {louvor.chords && displayChords && (
                  <>
                    {louvor.englishTitle.includes("(") ? (
                      <>
                        <h1
                          className={
                            splitTextChords
                              ? "praise-title"
                              : "praise-title-not-splitted"
                          }
                        >
                          {louvor.englishSongBookNumber
                            ? louvor.englishSongBookNumber + " - "
                            : ""}
                          {louvor.englishTitle.split("(")[0].trim()}
                        </h1>
                        <h2
                          className={
                            splitTextChords
                              ? "praise-title"
                              : "praise-title-not-splitted"
                          }
                        >
                          {"(" + louvor.englishTitle.split("(")[1].trim()}
                        </h2>
                      </>
                    ) : (
                      <>
                        <h1
                          className={
                            splitTextChords
                              ? "praise-title"
                              : "praise-title-not-splitted"
                          }
                        >
                          {louvor.englishSongBookNumber
                            ? louvor.englishSongBookNumber + " - "
                            : ""}
                          {louvor.englishTitle}
                        </h1>
                      </>
                    )}
                    {louvor.portugueseTitle && (
                      <h3
                        className={
                          splitTextChords
                            ? "praise-title-portuguese"
                            : "praise-title-portuguese-not-splitted"
                        }
                      >
                        {louvor.portugueseSongBookNumber
                          ? louvor.portugueseSongBookNumber + " - "
                          : ""}
                        {louvor.portugueseTitle}
                      </h3>
                    )}

                    <div
                      className={
                        splitTextChords ? "praise-lines-container" : ""
                      }
                    >
                      <div
                        className={
                          splitTextChords
                            ? "praise-lines-1"
                            : "praise-lines-not-splitted-1"
                        }
                      >
                        {processChords(transposedChords(praiseChordsFirstPart))}
                      </div>
                      {constainsBreakChords && (
                        <div
                          className={
                            splitTextChords
                              ? "praise-lines-2"
                              : "praise-lines-not-splitted-2"
                          }
                        >
                          {processChords(
                            transposedChords(praiseChordsSecondPart)
                          )}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </ContainerPraise>
  );
}
