import React, { useState, useEffect, useRef } from 'react'
import { useLocation, useParams } from 'react-router-dom';
import { usePopUp } from './PopUpContext';
import { getAllModels, downloadModel, getExtendedModelMetadata, submitInferenceTask } from '../services/apiservice';
import { FaDownload, FaMagic } from "react-icons/fa";
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const BASELINE_STRUCTURED_INPUT_MODELS = new Set([
  'scd-baseline-classification',
  'af-baseline-classification',
])

const DINO_MODEL_NAME = 'scd-ecgdino'
const DINO_INPUT_NOTES = '12-lead ECG with a shape of [1, 12, -1]. The H5 file must contain the data in an "ecg" field. Minimum suggested signal length is 30 minutes.'

const EMPTY_BASELINE_INPUT = {
  age: '',
  bmi: '',
  sex: '',
  smoking_status: '',
  FU_length: '',
}

function ModelWorkspace() {
  const { modelId, modelVersion: routeModelVersion } = useParams()
  const location = useLocation()
  const modelName = location.state?.modelName ?? modelId
  const modelVersion = location.state?.modelVersion ?? routeModelVersion
  const [extendedMeta, setExtendedMeta] = useState(null)
  const [activeTab, setActiveTab] = useState('details')
  const [taskId, setTaskId] = useState(null)
  const fileInputRef = useRef(null);

  const { showPopUp } = usePopUp()
  const [acceptedFileTypes, setAcceptedFileTypes] = useState([])
  const [extMetaLoading, setExtMetaLoading] = useState(true)
  const [files, setFiles] = useState([]);
  const [previewUrls, setPreviewUrls] = useState([]);
  const [maxFilesAllowed, setMaxFilesAllowed] = useState(1)
  const [availableXai, setAvailableXai] = useState([])
  const [selectedXai, setSelectedXai] = useState([])
  const [baselineInput, setBaselineInput] = useState(EMPTY_BASELINE_INPUT)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const submissionInProgressRef = useRef(false)

  const isBaselineStructuredInput = BASELINE_STRUCTURED_INPUT_MODELS.has(
    String(modelName || '').trim().toLowerCase()
  )
  const isDinoModel = String(modelName || '').trim().toLowerCase() === DINO_MODEL_NAME

  useEffect(() => {
    if (!files.length) { setPreviewUrls([]); return; }
    const urls = files
      .filter(f => f.type.startsWith('image/'))
      .map(f => ({ name: f.name, url: URL.createObjectURL(f) }));
    setPreviewUrls(urls);
    return () => urls.forEach(u => URL.revokeObjectURL(u.url));
  }, [files]);

  useEffect(() => {
    document.title = modelName
    fetchExtendedMeta()
  }, [modelName, modelVersion])

  async function fetchExtendedMeta() {
    try {
      console.log('Fetching extended metadata for model:', modelName, 'version:', modelVersion)
      const res = await getExtendedModelMetadata(modelName, modelVersion)
      console.log('Extended metadata response:', res)
      //also set the accepted file types somewhere around here // accepted_file_types from input_types
      setAcceptedFileTypes(['.png', '.csv', '.h5']) //TEMP HARDCODED CHANGE LATER
      //console.log(res.data.input_type_description.accepted_file_types)
      if (res.success) {
        setExtendedMeta(res.data)
        setExtMetaLoading(false)
        const metadataFileTypes = res.data.input_type_description?.accepted_file_types || []
        const supportedFileTypes = isDinoModel ? ['.h5'] : metadataFileTypes
        setAcceptedFileTypes(supportedFileTypes)
        setMaxFilesAllowed(1)
        const selectableXai = (res.data.available_xai || []).filter(method => {
          const normalizedMethod = String(method).toLowerCase()
          return normalizedMethod !== 'embedded' && normalizedMethod !== 'combined'
        })
        setAvailableXai(selectableXai)
        setSelectedXai(selectableXai)
      }
    } catch (err) {
      console.error('Failed to fetch metadata:', err)
    }
  }

  // Download a specific model
  const handleModelDownload = async (modelId, version) => {
    try {
      await downloadModel(modelId, version)
    } catch (error) {
      console.error('Error downloading model:', error)
      showPopUp('Download error', `An error occurred while trying to download the model: ${error.message}`)
    }
  }

  const handleModelFinetune = async (modelId, version) => {
    // try {
    //   await downloadModel(modelId, version)
    // } catch (error) {
    //   console.error('Error downloading model:', error)
    //   showPopUp('Download error', `An error occurred while trying to download the model: ${error.message}`)
    // }
  }

  const handleModelSubmit = async () => {
    if (submissionInProgressRef.current) return

    let submissionFiles = files

    if (isBaselineStructuredInput) {
      const age = Number(baselineInput.age)
      const bmi = Number(baselineInput.bmi)
      const sex = Number(baselineInput.sex)
      const smokingStatus = Number(baselineInput.smoking_status)
      const followUpLength = Number(baselineInput.FU_length)

      if (Object.values(baselineInput).some(value => value === '')) {
        showPopUp('Missing input', 'Please complete all baseline model input fields.')
        return
      }
      if (!Number.isInteger(age) || age < 18 || age > 100) {
        showPopUp('Invalid age', 'Age must be a whole number between 18 and 100.')
        return
      }
      if (!Number.isFinite(bmi) || bmi < 10 || bmi > 60) {
        showPopUp('Invalid BMI', 'BMI must be a number between 10 and 60.')
        return
      }
      if (![1, 2].includes(sex)) {
        showPopUp('Invalid sex', 'Please select Male or Female.')
        return
      }
      if (![1, 2, 3].includes(smokingStatus)) {
        showPopUp('Invalid smoking status', 'Please select a smoking status.')
        return
      }
      if (!Number.isInteger(followUpLength) || followUpLength <= 0) {
        showPopUp('Invalid follow-up length', 'Follow-up length must be a whole number greater than 0.')
        return
      }

      const payload = {
        age,
        bmi,
        sex,
        smoking_status: smokingStatus,
        FU_length: followUpLength,
      }
      const jsonFile = new File(
        [JSON.stringify(payload)],
        `${modelName}-input.json`,
        { type: 'application/json' }
      )
      submissionFiles = [jsonFile]
    } else if (!files.length) {
      showPopUp('No files selected', 'Please select at least one file before running inference.');
      return;
    }


    const formData = new FormData();
    submissionFiles.forEach(f => formData.append('files', f));   // same field name for every file

    // Keep the top-level model fields while the backend still validates them.
    formData.append('modelName', modelName);
    formData.append('modelVersion', modelVersion);
    formData.append('inference', JSON.stringify([
      {
        step: 1,
        modelName,
        modelVersion,
      },
    ]));
    formData.append('xai', JSON.stringify(selectedXai));

    submissionInProgressRef.current = true
    setIsSubmitting(true)

    try {
      const res = await submitInferenceTask(formData);
      if (res.success) {
        showPopUp('Task submitted', `Submitted with id: ${res.data}.`);
        setFiles([]);
        if (isBaselineStructuredInput) setBaselineInput(EMPTY_BASELINE_INPUT)
      } else {
        showPopUp('Submission failed', res.message ?? 'Unknown error');
      }
    } catch (err) {
      console.error('Error submitting inference task:', err);
      showPopUp('Submission failed', err.message);
    } finally {
      submissionInProgressRef.current = false
      setIsSubmitting(false)
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current.click();
  };

  const handleFileChange = (event) => {
    const selected = Array.from(event.target.files);
    if (!selected.length) return;
    if (selected.length + files.length > maxFilesAllowed) {
      showPopUp('Too many files', `You can only upload a maximum of ${maxFilesAllowed} file(s) for this model.`);
      return;
    }
    const accepted = [];
    const rejected = [];
    for (const f of selected) {
      const lower = f.name.toLowerCase();
      const ok = acceptedFileTypes.some(ext => lower.endsWith(ext.toLowerCase()));
      if (ok) accepted.push(f);
      else rejected.push(f.name);
    }
    if (rejected.length) {
      showPopUp('Invalid file type(s)',
        `Rejected (must be ${acceptedFileTypes.join(', ')}): ${rejected.join(', ')}`);
    }
    setFiles(prev => [...prev, ...accepted]);
    event.target.value = ""; // so re-picking the same file still fires onChange
  };

  const removeFile = (idx) => setFiles(prev => prev.filter((_, i) => i !== idx));

  const handleBaselineInputChange = event => {
    const { name, value } = event.target
    setBaselineInput(previous => ({ ...previous, [name]: value }))
  }

  return (
    <div className='main-multi-page-container main-theme-dark'>

      {/* LEFT PANEL - 33% */}
      <div className='main-multi-component-one model-workspace-sidebar'>
        {extMetaLoading ? (
          <div className='main-theme-light rounded-4 p-3'>
            <p>Loading model information...</p>
          </div>
        ) : (<>
          <section className='main-theme-light rounded-4 p-3 model-information-card'>
          <div className='d-flex align-items-baseline gap-2 flex-wrap'>
            <h5 className='mb-0'>{modelName}</h5>
            <span className='text-muted'>v{modelVersion}</span>
          </div>
          <hr />

          {/* Model quick info */}
          {/* <p className='mb-2'><strong>Author:</strong> {modelInfo?.author ?? '-'}</p> */}
          <p className='mb-2'><strong>Input:</strong> {extendedMeta?.input_type ?? '-'}</p>
          <p className='mb-2'><strong>Output:</strong> {extendedMeta?.output_type ?? '-'}</p>
          {!isBaselineStructuredInput && (<>
            <p className='mb-2'><strong>Input File type:</strong> {acceptedFileTypes.length
              ? acceptedFileTypes.join(', ')
              : '-'}</p>
            <p className='mb-2'><strong>Input File notes:</strong> {isDinoModel
              ? DINO_INPUT_NOTES
              : extendedMeta.input_type_description?.description || '-'}</p>
          </>)}
          </section>

          <section className={`main-theme-light rounded-4 p-3 inference-form-card ${isBaselineStructuredInput ? 'compact-baseline-form' : ''}`}>

          {isBaselineStructuredInput ? (
            <fieldset className='mb-3'>
              <legend className='patient-predictors-title fw-bold mb-3'>Patient Predictors</legend>

              <div className='mb-3'>
                <label className='form-label' htmlFor='baseline-age'>Age</label>
                <input
                  className='form-control'
                  id='baseline-age'
                  name='age'
                  type='number'
                  min='18'
                  max='100'
                  step='1'
                  placeholder='Age range from 18 to 100'
                  value={baselineInput.age}
                  onChange={handleBaselineInputChange}
                  required
                />
              </div>

              <div className='mb-3'>
                <label className='form-label' htmlFor='baseline-bmi'>BMI</label>
                <input
                  className='form-control'
                  id='baseline-bmi'
                  name='bmi'
                  type='number'
                  min='10'
                  max='60'
                  step='0.1'
                  placeholder='Value from 10 to 60'
                  value={baselineInput.bmi}
                  onChange={handleBaselineInputChange}
                  required
                />
              </div>

              <div className='mb-3'>
                <label className='form-label' htmlFor='baseline-sex'>Sex</label>
                <select
                  className={`form-select ${baselineInput.sex === '' ? 'text-muted' : ''}`}
                  id='baseline-sex'
                  name='sex'
                  value={baselineInput.sex}
                  onChange={handleBaselineInputChange}
                  required
                >
                  <option value=''>Male/Female</option>
                  <option className='text-dark' value='1'>Male</option>
                  <option className='text-dark' value='2'>Female</option>
                </select>
              </div>

              <div className='mb-3'>
                <label className='form-label' htmlFor='baseline-smoking-status'>Smoking Status</label>
                <select
                  className={`form-select ${baselineInput.smoking_status === '' ? 'text-muted' : ''}`}
                  id='baseline-smoking-status'
                  name='smoking_status'
                  value={baselineInput.smoking_status}
                  onChange={handleBaselineInputChange}
                  required
                >
                  <option value=''>Never/Former/Current</option>
                  <option className='text-dark' value='1'>Never</option>
                  <option className='text-dark' value='2'>Former</option>
                  <option className='text-dark' value='3'>Current</option>
                </select>
              </div>

              <div className='mb-3'>
                <label className='form-label' htmlFor='baseline-follow-up-length'>
                  Follow-up length
                </label>
                <input
                  className='form-control'
                  id='baseline-follow-up-length'
                  name='FU_length'
                  type='number'
                  min='1'
                  step='1'
                  placeholder='Days from baseline to event or end of follow-up'
                  value={baselineInput.FU_length}
                  onChange={handleBaselineInputChange}
                  required
                />
              </div>
            </fieldset>
          ) : (
          <fieldset className='mb-3'>
            <legend className='fs-6 fw-bold mb-3'>Inference Input</legend>
          <div className='border rounded-3 p-4 text-center' style={{ borderStyle: 'dashed' }}>
            <input
              type="file"
              multiple
              ref={fileInputRef}
              onChange={handleFileChange}
              style={{ display: "none" }}
              accept={acceptedFileTypes.join(',')}
              disabled={acceptedFileTypes.length === 0}
            />
            <button className='btn btn-projectcolored mb-2' onClick={handleBrowseClick} disabled={isSubmitting}>
              {files.length ? 'Add More Files' : 'Add File'}
            </button>
            {files.length > 0 && (
              <ul className='list-unstyled mt-2 mb-0 text-start'>
                {files.map((f, i) => (
                  <li key={i} className='d-flex justify-content-between align-items-center mb-1'>
                    <small>{f.name} <span className='text-muted'>({(f.size / 1024).toFixed(1)} KB)</span></small>
                    <button className='btn btn-sm btn-link text-danger p-0' onClick={() => removeFile(i)}>×</button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          </fieldset>
          )}

          {availableXai.length > 0 && (
            <fieldset className='mb-3 xai-methods-fieldset'>
              <legend className='fs-6 fw-bold mb-2'>Explainability methods</legend>
              {availableXai.map(method => {
                const checkboxId = `xai-${String(method).replace(/[^a-zA-Z0-9_-]/g, '-')}`
                return (
                  <div className='form-check' key={method}>
                    <input
                      className='form-check-input'
                      type='checkbox'
                      id={checkboxId}
                      checked={selectedXai.includes(method)}
                      onChange={event => setSelectedXai(previous =>
                        event.target.checked
                          ? [...previous, method]
                          : previous.filter(selectedMethod => selectedMethod !== method)
                      )}
                    />
                    <label className='form-check-label' htmlFor={checkboxId}>{method}</label>
                  </div>
                )
              })}
            </fieldset>
          )}

          <button
            className='btn btn-projectcolored w-100 mb-2'
            onClick={handleModelSubmit}
            hidden={!isBaselineStructuredInput && !files.length}
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? (
              <span className='d-inline-flex align-items-center gap-2'>
                <span className='spinner-border spinner-border-sm' aria-hidden='true'></span>
                {isBaselineStructuredInput ? 'Submitting...' : 'Uploading...'}
              </span>
            ) : (
              isBaselineStructuredInput
                ? 'Run Inference'
                : `Run Inference (${files.length} file${files.length !== 1 ? 's' : ''})`
            )}
          </button>

          {/* Actions */}
          {/* <button className='btn btn-projectcolored w-100 mb-2' onClick={handleModelSubmit} hidden={!file}>
            Run inference
          </button> */}
          </section>
        </>)}
      </div>

      {/* RIGHT PANEL - 66% */}
      <div className='main-multi-component-two main-theme-light rounded-4 p-3 model-workspace-panel'>
        {/* Tabs */}
        <div className='d-flex gap-3 mb-3'>
          <span
            className={`tab-link ${activeTab === 'details' ? 'active-link' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('details')}>
            Details
          </span>
          <span
            className={`tab-link ${activeTab === 'description' ? 'active-link' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('description')}>
            Description
          </span>
          {/* <span
            className={`tab-link ${activeTab === 'results' ? 'active-link' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('results')}>
            Results
          </span> */}
        </div>

        {/* Tab content */}
        {activeTab === 'details' && (
          <div className='content-controller'>
            {/* Model info - always visible */}
            {/* <h6>Model information</h6> */}
            <p className='mb-1'><strong>Author:</strong> {extendedMeta?.author || '-'}</p>
            <p className='mb-1'><strong>Contact:</strong> {extendedMeta?.author_contact
              ? <a href={`mailto:${extendedMeta.author_contact}`}>{extendedMeta.author_contact}</a>
              : '-'}
            </p>
            <p className='mb-1'><strong>Dataset:</strong> {extendedMeta?.dataset || '-'}</p>
            <p className='mb-1'><strong>ICD code:</strong> {extendedMeta?.icd_code || '-'}</p>
            <p className='mb-1'><strong>Model size:</strong> {extendedMeta?.model_size_bytes
              ? `${(extendedMeta.model_size_bytes / 1024 / 1024).toFixed(1)} MB`
              : '-'}
            </p>
            <p className='mb-1'><strong>Created:</strong> {extendedMeta?.creation_timestamp
              ? new Date(extendedMeta.creation_timestamp).toLocaleDateString()
              : '-'}
            </p>
            <p className='mb-3'><strong>Publications:</strong> {extendedMeta?.publication_links?.length > 0
              ? extendedMeta.publication_links.map((link, i) => (
                <a key={i} href={link} target='_blank' rel='noreferrer'>{link}</a>
              ))
              : '-'}
            </p>
            <p className='mb-1'><strong>Downloadable:</strong> {extendedMeta?.is_downloadable ? (<button className="btn btn-projectcolored btn-sm" onClick={() => handleModelDownload(extendedMeta.name, extendedMeta.version)}>
              <FaDownload />
            </button>) : '-'}</p>
            <p className='mb-3'><strong>Finetunable:</strong> {extendedMeta?.is_finetunable ? (<button className="btn btn-projectcolored btn-sm" onClick={() => handleModelFinetune(extendedMeta.name, extendedMeta.version)}>
              <FaMagic />
            </button>) : '-'}</p>

            {/* Metrics */}
            <h6>Metrics</h6>
            {extendedMeta?.metrics && Object.keys(extendedMeta.metrics).length > 0
              ? <table className='table table-sm table-custom model-metrics-table'>
                <tbody>
                  {Object.entries(extendedMeta.metrics).map(([key, val]) => (
                    <tr key={key}>
                      <td>{key}</td>
                      <td>{val}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              : <p className='text-muted'>-</p>
            }

          </div>
        )}

        {activeTab === 'description' && (
          <div className='content-controller'>
            {extendedMeta?.metadata
              ? <div className='model-markdown'>
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  components={{
                    a: ({ children, ...props }) => <a {...props} target='_blank' rel='noreferrer'>{children}</a>,
                    img: ({ ...props }) => <img {...props} className='img-fluid rounded' loading='lazy' />,
                  }}
                >
                  {String(extendedMeta.metadata)}
                </ReactMarkdown>
              </div>
              : <p className='text-muted'>-</p>
            }

            {extendedMeta?.images?.length > 0 && extendedMeta.images.map((img, i) => (
              <div key={i} className='text-center my-3'>
                <img src={img.data} alt={img.name} style={{ maxWidth: '100%' }} />
                <small className='d-block mt-1 text-muted'>{img.name}</small>
              </div>
            ))}
          </div>
        )}

        {/* {activeTab === 'results' && (
          <div
            className='content-controller'
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt='Input'
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                }}
              />
            ) : (
              <p className='text-muted'>
                No inference results yet. Upload data and run a model to see results here.
              </p>
            )}
          </div>
        )} */}
      </div>
    </div>
  )
}

export default ModelWorkspace
