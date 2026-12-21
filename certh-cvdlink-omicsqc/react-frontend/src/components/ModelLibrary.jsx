import React, { useState, useEffect } from 'react'
import { FaDownload } from "react-icons/fa";
import { useNavigate } from 'react-router-dom';
const mockData = [
  {
    "modelId": "t4.4_example_model_v1",
    "modelTitle": "InferXfromSignal",
    "modelVersion": "1",
    "expectedDate": "31/12/2025",
    "developers": "TAU (T4.4)",
    "authors": "Mikko Huopalainen",
    "authorContact": "mikko.huopalainen@tuni.fi",
    "description": "Model for determining probability of X from signal data",
    "functions": "LinearRegression",
    "datasetDescription": "OpenSignalDataset",
    "inputData": "(x, y, z), raw .wav signal",
    "outputData": "(x, y, z), Probability of X",
    "notes": ""
  },
  {
    "modelId": "t4.1_local_encoder",
    "modelTitle": "ECGLocalEncoder",
    "modelVersion": "1",
    "expectedDate": "2025-09-31",
    "developers": "TUDa (T4.1)",
    "authors": "Jad Haidamous",
    "authorContact": "haidamous@kismed.tu-darmstadt.de",
    "description": "Model for generating lead specific informative features (embeddings) from ECG data",
    "functions": "LocalEncoder",
    "datasetDescription": "PhysioNet2021, Code, MIMIC-IV, Incentia11k",
    "inputData": "(n_batches, n_leads, n_samples), raw ecg signal",
    "outputData": "(n_batches, n_tokens, embedding_dim), Embeddings",
    "notes": ""
  },
  {
    "modelId": "t4.1_global_encoder",
    "modelTitle": "ECGGlobalEncoder",
    "modelVersion": "1",
    "expectedDate": "2025-09-31",
    "developers": "TUDa (T4.1)",
    "authors": "Jad Haidamous",
    "authorContact": "haidamous@kismed.tu-darmstadt.de",
    "description": "Model for generating informative features (embeddings) from all of the leads of ECG data",
    "functions": "GlobalEncoder",
    "datasetDescription": "PhysioNet2021, Code, MIMIC-IV",
    "inputData": "(n_batches, n_tokens, embedding_dim), Embeddings from LocalEncoder",
    "outputData": "(n_batches, n_tokens, embedding_dim), Embeddings",
    "notes": ""
  },
  {
    "modelId": "t4.1_xx_classifier",
    "modelTitle": "xxClassifier",
    "modelVersion": "1",
    "expectedDate": "2025-09-31",
    "developers": "TUDa (T4.1)",
    "authors": "Jad Haidamous",
    "authorContact": "haidamous@kismed.tu-darmstadt.de",
    "description": "Model for classifying the disease xx from ECG data",
    "functions": "xxClassifier",
    "datasetDescription": "tbd",
    "inputData": "(n_batches, n_tokens, embedding_dim), Embeddings from GlobalEncoder",
    "outputData": "(n_batches, n_classes), Probability of disease xx",
    "notes": ""
  },
  {
    "modelId": "t4.3_INOMRA",
    "modelTitle": "INter-Omics Many-to-many Relations Analysis",
    "modelVersion": "1",
    "expectedDate": "12/31/2025",
    "developers": "TAUH (T4.3)",
    "authors": "-",
    "authorContact": "-",
    "description": "An integrative model for multiomics data analysis to identify cardiovascular disease/trait specific molecular profiles",
    "functions": "Biclustering",
    "datasetDescription": "Multiomics",
    "inputData": "Preprocessed multiomic data (for example, transcriptomics and DNA methylation data matrices)",
    "outputData": "List of trait specific multiomic biomarkers and associated biological processes",
    "notes": ""
  },
  {
    "modelId": "t4.2_angio_seg_nnunet",
    "modelTitle": "Coronary-segmentation-angio",
    "modelVersion": "1",
    "expectedDate": "06/01/2025",
    "developers": "VICOM (T4.2)",
    "authors": "Miriam Gutierrez, Laura Valeria Perez, Nerea Arrarte, Karen López-Linares",
    "authorContact": "mgutierrez@vicomtech.org, klopez@vicomtech.org",
    "description": "Coronary artery segmentation from angiograms (single frame) using nnunet framework and custom loss",
    "functions": "Segmentation",
    "datasetDescription": "Open source angiogram images",
    "inputData": "",
    "outputData": "",
    "notes": ""
  },
  {
    "modelId": "t4.3 _AF_Gen_PGS",
    "modelTitle": "AF_Gen_PGS_ML",
    "modelVersion": "1",
    "expectedDate": "3/30/2026",
    "developers": "AUTH (T4.3)",
    "authors": "Ada Tsoureki, Alexandra Kosvyra, Ioanna Chouvarda",
    "authorContact": "adatsoureki@gmail.com, aekosvyra@gapps.auth.gr",
    "description": "Atrial Fibrillation Prediction: Machine Learning approaches with genomic data incorporating Polygenic Risk Scores",
    "functions": "ML classification algorithm(s) - TBD (possible algorithms: Random forest, Logistic regression, other)",
    "datasetDescription": "mutational and demographic data, openly available PGS",
    "inputData": "tabular data (vcf, txt, tab, tsv, csv)",
    "outputData": "text describing the prediction with probability",
    "notes": ""
  },
  {
    "modelId": "t4.3_SCD_Gen_Met",
    "modelTitle": "SCD_Gen_Met_GNN",
    "modelVersion": "1",
    "expectedDate": "6/30/2026",
    "developers": "AUTH (T4.3)",
    "authors": "Alexandra Kosvyra, Ioanna Chouvarda",
    "authorContact": "aekosvyra@gapps.auth.gr",
    "description": "The risk of long-term sudden cardiac death: Implementation with omics, metabolomics and clinical data in GNNs.",
    "functions": "graph neural networks",
    "datasetDescription": "mutational, meatbolomic and clinical data",
    "inputData": "tabular data (vcf, txt, csv)",
    "outputData": "text describing the prediction with probability",
    "notes": ""
  },
  {
    "modelId": "t4.3 _HFpEF_Clinical",
    "modelTitle": "HFpEF_Clinical_DL",
    "modelVersion": "1",
    "expectedDate": "12/31/2025",
    "developers": "AUTH (T4.3)",
    "authors": "Giwrgos Tsakonas, Alexandra Kosvyra, Ioanna Chouvarda",
    "authorContact": "tsakonas.giorgos95@gmail.com , aekosvyra@gapps.auth.gr",
    "description": "HFpEF prediction: Deep Learning approaches with EHR data",
    "functions": "convolutional neural networks (CNNs)",
    "datasetDescription": "Structured EHR data",
    "inputData": "tabular data(txt, csv)",
    "outputData": "text describing the prediction with probability",
    "notes": ""
  },
  {
    "modelId": "t4.1_HFpEF_ECG",
    "modelTitle": "HFpEF_ECG",
    "modelVersion": "1",
    "expectedDate": "12/31/2025",
    "developers": "AUTH (T4.1)",
    "authors": "Ioanna Chouvarda,Ioannis Marios Karagiannis",
    "authorContact": "ioannach@auth.gr, ikaragij@auth.gr",
    "description": "Model for classifying HF based on EF using ECG data",
    "functions": "feature extraction, ML classification algorithm(s): SVM, Random Forest, XGBoost",
    "datasetDescription": "HRV, ECG Wavelet features and demographic data",
    "inputData": "ECGs",
    "outputData": "EF class(preserved, reduced EF)",
    "notes": ""
  },
  {
    "modelId": "t4.2_HFpEF_radiomics_US",
    "modelTitle": "HFpEF_radiomics_ML",
    "modelVersion": "1",
    "expectedDate": "12/31/2025",
    "developers": "AUTH (T4.2)",
    "authors": "Dimitrios Filos, Eleftheria Vorgiazidou, Ioanna Chouvarda",
    "authorContact": "dimfilos@auth.gr",
    "description": "Model for classifying HF based on EF using ultrasound images",
    "functions": "XGBoost",
    "datasetDescription": "Ultrasound images from end systole and end diastole in 2/4 chamber view",
    "inputData": "dcm images",
    "outputData": "EF class (preserved, reduced EF) and EF value estimation",
    "notes": ""
  }
]
import { getAllModels, getModelDisplayImage } from '../services/apiservice';
import MediaCard from './MediaCard';
import cvdLinkLogo from '../assets/CVDLINK_logo-h.png';



function ModelLibrary() {
  const [modelData, setModelData] = useState([])
  const [dataLoading, setDataLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [loadError, setLoadError] = useState('')
  const navigate = useNavigate();
  const [modelImages, setModelImages] = useState({});

  useEffect(() => {
    document.title = "Models";
    initModelData()
  }, []);

  useEffect(() => {
    if (!modelData?.length) return;

    let cancelled = false;

    (async () => {
      const entries = await Promise.all(
        modelData.map(async (model) => {
          const key = `${model.name}@${model.version}`;
          try {
            const req = await getModelDisplayImage(model.name, model.version);
            if (req.success && req.data?.image) {
              const src = `data:image/${req.data.type ?? 'png'};base64,${req.data.image}`;
              return [key, src];
            }
          } catch (err) {
            console.log('Error fetching model display image:', err);
          }
          return [key, null];
        })
      );

      if (!cancelled) {
        setModelImages(Object.fromEntries(entries));
      }
    })();

    return () => { cancelled = true; };
  }, [modelData]);

  async function initModelData() {
    setDataLoading(true)
    setLoadError('')
    try {
      const req = await getAllModels()
      if (req.success) {
        console.log(req.data)
        setModelData(Array.isArray(req.data) ? req.data : [])
      } else {
        console.log('Error fetching model data:', req);
        if (import.meta.env.VITE_DEV_BYPASS_AUTH === 'true') {
          setModelData(mockData)
        } else {
          setModelData([])
          setLoadError(req.message || 'The model service is currently unavailable.')
        }
      }
    } catch (error) {
      console.log('Error fetching model data:', error);
      setModelData([])
      setLoadError('The model service is currently unavailable.')
    } finally {
      setDataLoading(false)
    }
  }

 
  function sanitizeUrl(url) {
    return url.toLowerCase().replace(/\s+/g, '-');
  }

  function handleModelClick(modelInfo) {
    const urlSafeTitle = sanitizeUrl(modelInfo.name)
    navigate(`/models/${urlSafeTitle}/${modelInfo.version}`, { state: { modelName: modelInfo.name, modelVersion: modelInfo.version } });
  }

  const filteredModels = (modelData ?? []).filter((model) => {
    const searchValue = [
      model.name,
      model.description,
      model.author,
      model.category,
      model.subcategory,
      model.input_type,
      model.output_type,
    ].filter(Boolean).join(' ').toLowerCase();

    return searchValue.includes(searchTerm.trim().toLowerCase());
  });


  if (dataLoading) {
    return (
      <div className='main-theme-dark main-single-page-container'>
        <div className='main-theme-light main-single-component-centered rounded-5 overflow-auto d-flex align-items-center justify-content-center'>
          Loading data...
        </div>
      </div>
    )
  }


  return (
    <div className='main-theme-dark main-single-page-container'>
      <div className='model-library-shell main-single-component-centered overflow-auto'>
        <div className='model-library-header'>
          <div>
            <p className='model-library-eyebrow'>CVDLINK model store</p>
            <h1>Model Library</h1>
            <p className='model-library-subtitle'>
              Browse available AI models, inspect metadata, and start inference tasks from the local CVDLINK environment.
            </p>
          </div>

          <div className='model-library-summary' aria-label='Available model count'>
            <span>{filteredModels.length}</span>
            <small>{filteredModels.length === 1 ? 'model shown' : 'models shown'}</small>
          </div>
        </div>

        <div className='model-library-toolbar'>
          <div className='model-library-search'>
            <i className='bi bi-search' aria-hidden='true'></i>
            <input
              type='search'
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder='Search by model, author, modality, input or output type'
              aria-label='Search models'
            />
          </div>
        </div>

        <div className='content-controller'>
          {loadError ? (
            <div className='model-library-empty'>
              <h2>Unable to load models</h2>
              <p>{loadError}</p>
              <button className='btn btn-projectcolored' onClick={initModelData}>Retry</button>
            </div>
          ) : filteredModels.length === 0 ? (
            <div className='model-library-empty'>
              <h2>No models found</h2>
              <p>Try a different search term or clear the search field.</p>
              <button className='btn btn-projectcolored' onClick={() => setSearchTerm('')}>Clear search</button>
            </div>
          ) : (
          <div className="model-card-grid">
            {filteredModels.map((model) => {
              const key = `${model.name}@${model.version}`;
              return (
                <MediaCard
                  key={key}
                  title={model.name}
                  description={model.description}
                  version={model.version}
                  author={model.author}
                  inputType={model.input_type}
                  outputType={model.output_type}
                  image={modelImages[key] || cvdLinkLogo}
                  onClick={() => handleModelClick(model)}
                  models={null}
                />
              );
            })}
          </div>
          )}

          {/* <table className='table table-hover mx-auto text-center table-custom' style={{ width: '98%' }}>
            <thead>
              <tr>
                <th onClick={() => handleHeaderClick({ key: 'name' })} style={{ cursor: 'pointer' }}>
                  Name {sort.keyToSort === 'name' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'description' })} style={{ cursor: 'pointer' }}>
                  Description {sort.keyToSort === 'description' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'author_contact' })} style={{ cursor: 'pointer' }}>
                  Contact {sort.keyToSort === 'author_contact' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'input_type' })} style={{ cursor: 'pointer' }}>
                  Input Type {sort.keyToSort === 'input_type' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th onClick={() => handleHeaderClick({ key: 'output_type' })} style={{ cursor: 'pointer' }}>
                  Output Type {sort.keyToSort === 'output_type' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>
                <th>Metrics</th>
                <th onClick={() => handleHeaderClick({ key: 'dataset' })} style={{ cursor: 'pointer' }}>
                  Dataset {sort.keyToSort === 'dataset' && (<i className={`ms-2 bi ${sort.direction === 'asc' ? 'bi-caret-down-fill' : 'bi-caret-up-fill'}`}></i>)}
                </th>

                <th>Download</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              

              {getSortedArray(modelData ?? []).map((model, i) => {
                return (
                  <tr key={i}>
                    <td>{model.name}</td>
                    <td>{model.description}</td>
                    <td>{model.author_contact}</td>
                    <td>{model.input_type}</td>
                    <td>{model.output_type}</td>
                    <td>
                      {Object.keys(model.metrics ?? {}).length > 0
                        ? Object.entries(model.metrics).map(([key, val]) => `${key}: ${val}`).join(', ')
                        : '-'}
                    </td>
                    <td>{model.dataset}</td>
                    <td>
                      {model.is_downloadable ? (<button className="btn btn-projectcolored btn-sm" onClick={() => handleModelDownload(model.name, model.version)}>
                        <FaDownload />
                      </button>) : '-'}
                    </td>
                    <td>
                      <button className="btn btn-projectcolored btn-sm" onClick={() => handleGetExtMetadata(model.name, model.version)}>View</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table> */}
          {/* <div className=''>
            <button className='btn btn-projectcolored btn-sm' onClick={() => submitTasklist(taskRequest)}>Submit Task</button>
            <button className='btn btn-projectcolored btn-sm ms-2' onClick={() => getTasklistStatus(currentTaskId)}>Check task status</button>
            <button className='btn btn-projectcolored btn-sm ms-2' onClick={() => getModelHealth()}>Check health</button>
          </div> */}

        </div>
      </div>
    </div>
  )
}

export default ModelLibrary
