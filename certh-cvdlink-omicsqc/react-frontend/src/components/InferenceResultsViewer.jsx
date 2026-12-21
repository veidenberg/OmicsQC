import React, { useState, useEffect } from 'react'
import { useLocation, useParams } from 'react-router-dom';
import { getExtendedModelMetadata, getInferenceResults, getxAIResults } from '../services/apiservice';
import { FaCompress, FaExpand, FaSearchMinus, FaSearchPlus } from "react-icons/fa";
import ReactECharts from 'echarts-for-react';

const BASELINE_MODELS = new Set([
  'scd-baseline-classification',
  'af-baseline-classification',
])

const DINO_INPUT_NOTES = '12-lead ECG with a shape of [1, 12, -1]. The H5 file must contain the data in an "ecg" field. Minimum suggested signal length is 30 minutes.'

const BASELINE_FIELD_LABELS = {
  age: 'Age',
  bmi: 'BMI',
  sex: 'Sex',
  smoking_status: 'Smoking Status',
  FU_length: 'Follow-up Length (days)',
}

const BASELINE_VALUE_LABELS = {
  sex: { '1': 'Male', '2': 'Female' },
  smoking_status: { '1': 'Never', '2': 'Former', '3': 'Current' },
}

//page load flow:

//model metadata for the drawer
//model input image or w/e if it's something that has a visual component
//model inference output, same as above
//model xAI output


function InferenceResultsViewer() {
  const { taskId: routeTaskId } = useParams()
  const location = useLocation()
  const modelName = location.state?.modelName
  const modelVersion = location.state?.modelVersion
  const taskId = location.state?.taskId ?? routeTaskId
  const routedInputFileName = location.state?.inputFileName ?? ''
  const isBaselineModel = BASELINE_MODELS.has(String(modelName || '').trim().toLowerCase())
  const isDinoModel = String(modelName || '').trim().toLowerCase() === 'scd-ecgdino'
  const isAngioModel = String(modelName || '').trim().toLowerCase() === 'unet-angio-segmentator'
  const isFileInputModel = isDinoModel || isAngioModel
  const showsInputInLeftPanel = isBaselineModel || isDinoModel
  const [extendedMeta, setExtendedMeta] = useState(null)
  const [activeTab, setActiveTab] = useState(showsInputInLeftPanel ? 'inferenceResults' : 'originalInput')
  const [activeSubTab, setActiveSubTab] = useState('')

  const [extMetaLoading, setExtMetaLoading] = useState(true)

  const [inputFileUrl, setInputFileUrl] = useState(null)
  const [inputFileName, setInputFileName] = useState(routedInputFileName)
  const [inputText, setInputText] = useState('')
  const [baselineInputRows, setBaselineInputRows] = useState([])
  const [inputLoadComplete, setInputLoadComplete] = useState(false)
  const [inferenceFileUrl, setInferenceFileUrl] = useState(null)
  const [xAIFiles, setXAIFiles] = useState([]);
  const [availableXAI, setAvailableXAI] = useState([])
  const [inferenceResultView, setInferenceResultView] = useState('')
  const [finalChart, setFinalChart] = useState({})
  const [baselineRisk, setBaselineRisk] = useState(null)
  const [xaiZoom, setXaiZoom] = useState(1)
  const [xaiFitToView, setXaiFitToView] = useState(true)
  const [xaiFullscreen, setXaiFullscreen] = useState(false)
  const [dinoSegmentRisks, setDinoSegmentRisks] = useState([])


  useEffect(() => {
    document.title = modelName
    setActiveTab(showsInputInLeftPanel ? 'inferenceResults' : 'originalInput')
    fetchExtendedMeta()
  }, [modelName, modelVersion])

  useEffect(() => {
    if (!taskId) return;
    setInputFileName(routedInputFileName)
    fetchInferenceResults()
    fetchXaiResults()
  }, [taskId, routedInputFileName])

  useEffect(() => {
    setXaiZoom(1)
    setXaiFitToView(true)
  }, [activeSubTab])



  const getEffectiveContentType = (file) => {
    // Some current API outputs contain PNG bytes while still carrying the
    // generic JSON filename/content type. Prefer the file signature so the
    // result remains viewable until the backend metadata is corrected.
    if (file.data?.startsWith('iVBORw0KGgo')) return 'image/png'
    return file.contentType
  }
  const toDataUri = (file) => `data:${getEffectiveContentType(file)};base64,${file.data}`;
  const decodeBase64Text = (data) => {
    const bytes = Uint8Array.from(atob(data), c => c.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  }

  const parseBaselineInput = (text) => {
    let valuesByField

    try {
      const parsed = JSON.parse(text)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) valuesByField = parsed
    } catch {
      const [headerLine, valueLine] = text.trim().split(/\r?\n/)
      if (headerLine && valueLine) {
        const headers = headerLine.split(',').map(value => value.trim())
        const values = valueLine.split(',').map(value => value.trim())
        valuesByField = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
      }
    }

    if (!valuesByField) return []

    return Object.keys(BASELINE_FIELD_LABELS)
      .filter(field => Object.prototype.hasOwnProperty.call(valuesByField, field))
      .map(field => {
        const rawValue = String(valuesByField[field])
        const valueLabel = BASELINE_VALUE_LABELS[field]?.[rawValue]
        return {
          field: BASELINE_FIELD_LABELS[field],
          value: valueLabel ? `${valueLabel} (${rawValue})` : rawValue,
        }
      })
  }

  async function fetchInferenceResults() {
    try {
      console.log('Fetching inference results for task:', taskId)
      const res = await getInferenceResults(taskId)
      console.log('Inference results response:', res)
      if (res.success) {
        const { input, output } = res.data;
        if (input?.[0]) {
          const inputFile = input[0]
          const inputExtension = inputFile.originalName?.split('.').pop()?.toLowerCase()
          const responseInputFileName =
            inputFile.originalName || inputFile.fileName || inputFile.filename || inputFile.name || ''
          if (responseInputFileName) setInputFileName(responseInputFileName)
          if (inputFile.contentType?.startsWith('image/')) {
            setInputFileUrl(toDataUri(inputFile))
          } else if (
            inputFile.contentType?.includes('json') ||
            inputFile.contentType?.includes('csv') ||
            inputFile.contentType?.startsWith('text/') ||
            ['csv', 'json'].includes(inputExtension)
          ) {
            const decodedInput = decodeBase64Text(inputFile.data)
            setInputText(decodedInput)
            if (isBaselineModel) setBaselineInputRows(parseBaselineInput(decodedInput))
          }
        }
        if (output?.[0]) {
          const file = output[0];
          const effectiveContentType = getEffectiveContentType(file)
          if (effectiveContentType === 'application/json') {
            const json = JSON.parse(decodeBase64Text(file.data));
            console.log('Parsed JSON inference results:', json);
            await createChart(json)
            //showPopUp('Inference Results', <pre>{JSON.stringify(json, null, 2)}</pre>);
            return;
          } else if (effectiveContentType.startsWith('image/')) {
            setInferenceFileUrl(toDataUri(output[0]));
            setInferenceResultView('image')
          }

        }

      }
    } catch (err) {
      console.error('Failed to fetch inference results:', err)
    } finally {
      setInputLoadComplete(true)
    }
  }

  async function createChart(predictionResults) {
    //console.log('Creating chart with prediction results:', predictionResults)
    let prediction;
    let option;
    switch (modelName) {
      case 'unet-angio-segmentator':
        //no chart, we set the flag to display an image
        break;
      case 'ecg-dinov3':
        prediction = predictionResults
        //console.log('Prediction for ECG-DINOv3:', prediction)
        //console.log('prediction probabilities:', prediction?.probabilities)
        if (!prediction) break;
        option = buildDinoOption(prediction);
        break;
      case 'scd-ecgdino':
        {
          const segmentRisks = getDinoRisks(predictionResults)
          setDinoSegmentRisks(segmentRisks)
          setBaselineRisk(segmentRisks.length > 0 ? Math.max(...segmentRisks) : null)
        }
        setInferenceResultView('baselineRisk')
        return
      case 'af-pgs':
        //confidence plot
        prediction = predictionResults
        if (!prediction) break;
        option = buildAFPGSOption(prediction)
        break;
      case 'hfpef-ecg':
        //3 bar plot here
        prediction = predictionResults?.[0]?.predictions?.[0];
        if (!prediction?.probabilities) break;
        option = buildHFPEFOption(prediction);
        break;
      case 'scd-baseline-classification':
      case 'af-baseline-classification':
        setBaselineRisk(getBaselineRisk(predictionResults))
        setInferenceResultView('baselineRisk')
        return
      default:
        break;
    }
    if (option) {
      setFinalChart(option);
      setInferenceResultView('chart')
    }

  }

  function getBaselineRisk(predictionResults) {
    const prediction = predictionResults?.predictions?.[0]
    const risk = prediction?.['.pred_1']
    return typeof risk === 'number' && Number.isFinite(risk) ? risk : null
  }

  function getDinoRisks(predictionResults) {
    const unwrapNumbers = value => {
      if (typeof value === 'number' && Number.isFinite(value)) return [value]
      if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return [Number(value)]
      if (Array.isArray(value)) {
        return value.flatMap(unwrapNumbers)
      }
      if (value && typeof value === 'object') {
        for (const key of ['predictions', 'results', 'values', 'inference', 'risk', 'probability', 'prediction', 'value']) {
          if (Object.prototype.hasOwnProperty.call(value, key)) {
            return unwrapNumbers(value[key])
          }
        }
      }
      return []
    }

    return unwrapNumbers(predictionResults)
      .map(risk => risk > 1 ? risk / 100 : risk)
      .filter(risk => Number.isFinite(risk) && risk >= 0 && risk <= 1)
  }

  function buildDinoRiskOption(segmentRisks) {
    const percentageData = segmentRisks.map(risk => Number((risk * 100).toFixed(3)))
    const segmentLabels = segmentRisks.map((_, index) => index + 1)
    const dataMin = Math.min(...percentageData)
    const dataMax = Math.max(...percentageData)
    const range = dataMax - dataMin
    const padding = range === 0 ? Math.max(1, dataMax * 0.05) : Math.max(1, range * 0.25)
    const yMin = Math.max(0, Math.floor(dataMin - padding))
    const yMax = Math.min(100, Math.ceil(dataMax + padding))

    return {
      grid: { left: 58, right: 24, top: 38, bottom: 58, containLabel: true },
      tooltip: {
        trigger: 'axis',
        formatter: params => {
          const point = params?.[0]
          return point ? `<strong>${point.axisValue}</strong><br/>SCD risk: ${Number(point.value).toFixed(1)}%` : ''
        },
      },
      xAxis: {
        type: 'category',
        data: segmentLabels,
        boundaryGap: true,
        name: 'Segment number',
        nameLocation: 'middle',
        nameGap: 38,
        axisLine: { lineStyle: { color: '#8b9991' } },
        axisLabel: { color: '#596a61', hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        min: yMin,
        max: yMax === yMin ? Math.min(100, yMin + 1) : yMax,
        splitNumber: 5,
        name: '4-year SCD risk',
        axisLabel: { formatter: '{value}%', color: '#596a61' },
        splitLine: { lineStyle: { color: 'rgba(50, 79, 63, 0.12)' } },
      },
      series: [{
        name: '4-year SCD risk',
        type: 'line',
        data: percentageData,
        smooth: 0.2,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { width: 3, color: '#4f998e' },
        itemStyle: { color: '#324f3f', borderColor: '#ffffff', borderWidth: 2 },
        areaStyle: { color: 'rgba(141, 209, 200, 0.24)' },
        markPoint: {
          symbolSize: 52,
          label: { formatter: params => `${Number(params.value).toFixed(1)}%`, fontWeight: 700 },
          itemStyle: { color: '#f2b84b' },
          data: [{ type: 'max', name: 'Peak risk' }],
        },
      }],
    }
  }

  /**
   * At least 1 tree burned for this. 
   */
  // Symmetric axis bound: round the data's max magnitude up to a clean step.
  function symmetricBound(values, step = 0.1) {
    const max = Math.max(0, ...values.map(Math.abs));
    const bound = Math.ceil(max / step) * step;
    return Math.round(bound * 1e6) / 1e6; // guard against artifacts like 3 * 0.1 = 0.30000000000000004
  }

  function buildAFPGSOption(predictions) {
    // color is added by the prediction label
    const COLORS = { Case: '#1fb8c0', Control: '#f8766d' }; // teal / salmon

    // plotted value is case/control difference, not the raw prediction, to show both in the same chart and make it easier to compare. the prediction label is still used to determine the color and which side of the axis it goes
    const rows = predictions
      .map(p => ({ name: p._row, diff: p.Case - p.Control, prediction: p.prediction }))
      .sort((a, b) => a.diff - b.diff);
    const bound = symmetricBound(rows.map(r => r.diff));
    const categories = rows.map(r => r.name);

    const controlData = rows.map(r => (r.prediction === 'Control' ? r.diff : '-'));
    const caseData = rows.map(r => (r.prediction === 'Case' ? r.diff : '-'));

    return {
      title: { text: 'Classification confidence', left: 'center' },
      tooltip: {
        trigger: 'item',
        valueFormatter: (v) => (typeof v === 'number' ? v.toFixed(3) : v),
      },
      legend: { right: 0, top: 'middle', orient: 'vertical' },
      grid: { left: '3%', right: '12%', top: '12%', bottom: '8%', containLabel: true },
      xAxis: {
        type: 'value',
        name: 'Case − Control probability',
        nameLocation: 'middle',
        nameGap: 28,
        ...(bound > 0 ? { min: -bound, max: bound } : {}),
      },
      toolbox: { feature: { saveAsImage: {} } },
      yAxis: {
        type: 'category',
        data: categories,
      },
      series: [
        {
          name: 'Control',
          type: 'bar',
          stack: 'diff',
          data: controlData,
          itemStyle: { color: COLORS.Control },
          markLine: {
            symbol: 'none',
            data: [{ xAxis: 0 }],
            lineStyle: { type: 'dashed', color: '#000', width: 1.5 },
            label: { show: false },
          },
        },
        {
          name: 'Case',
          type: 'bar',
          stack: 'diff',
          data: caseData,
          itemStyle: { color: COLORS.Case },
        },
      ],
    };
  }

   /**
   * End of tree burning 
   */

  function buildDinoOption(predictions) {
    const labels = predictions.map(p => p.Classifier);
    const values = predictions.map(p => p.Value);

    return {
      title: { text: 'ECG-DinoV3 Top 10 Classifications', left: 'center' },
      //backgroundColor: '#f5f5f5',
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        valueFormatter: (v) => `${v.toFixed(2)}%`,
      },
      grid: { left: '3%', right: '5%', bottom: '3%', containLabel: true },
      toolbox: { feature: { saveAsImage: {} } },
      xAxis: {
        type: 'category',
        data: labels,
        name: 'Classifier',
        nameLocation: 'middle',
        nameTextStyle: { fontSize: 16 },
        nameGap: 30,
        axisLabel: {
          show: true,
          fontSize: 9,
          interval: 0, 
        },
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 100,
        axisLabel: { formatter: (v) => `${v}%` },
        name: 'Probability',
        nameLocation: 'middle',
        nameGap: 45,
        nameTextStyle: { fontSize: 16 },
      },
      series: [
        {
          type: 'bar',
          data: values,
          itemStyle: { color: '#5470c6' }, // all blue
          label: {
            show: true,
            position: 'top',
            formatter: (p) => `${p.value.toFixed(2)}%`,
          },
        },
      ],
    };
  }

  function buildHFPEFOption(prediction) {
    const labels = Object.keys(prediction.probabilities);        // ['normal', 'HFrEF', 'HFpEF']
    const values = Object.values(prediction.probabilities);      // [0.099, 0.3571, 0.5438]
    const barColours = ['#4caf50', '#5470c6', '#e74c3c']
    return {
      title: { text: `Prediction for ${prediction.patient_id}`, left: 'center' },
      tooltip: {
        trigger: 'axis',
        valueFormatter: (v) => `${(v * 100).toFixed(2)}%`,
      },
      //toolbox: { feature: { saveAsImage: {}, dataZoom: {}, dataView: { readOnly: true } } },
      toolbox: { feature: { saveAsImage: {} } },
      grid: { left: '12%', right: '10%', bottom: '12%', containLabel: true },
      xAxis: {
        type: 'category',
        data: labels,
        name: 'Class',
        nameLocation: 'middle',
        nameTextStyle: { fontSize: 16 },
        nameGap: 30,
      },
      yAxis: {
        type: 'value',
        min: 0,
        max: 1,
        name: 'Probability',
        nameLocation: 'middle',
        nameGap: 45,
        nameTextStyle: { fontSize: 16 },
        axisLabel: { formatter: (v) => `${v * 100}%` },
      },
      series: [
        {
          type: 'bar',
          data: values.map((value, i) => ({
            value,
            //loop through the colours declared above to pain the bars
            itemStyle: { color: barColours[i] },
          })),
          label: {
            show: true,
            position: 'top',
            formatter: (p) => `${(p.value * 100).toFixed(1)}%`,
          },
          barWidth: '50%',
        },
      ],
    };
  }

  async function fetchXaiResults() {
    try {
      const res = await getxAIResults(taskId);
      console.log('xai results', res)
      if (res.success && res.data?.xai?.length > 0) {
        const files = res.data.xai ?? res.data.output ?? [];
        const mapped = files.map(f => ({
          name: f.originalName,
          url: toDataUri(f),
          method: f.originalName
            .replace(/\.[^.]+$/, '')
            .replace(/^xai[-_]/i, '')
            .toLowerCase(),
        }));
        setXAIFiles(mapped);
        setAvailableXAI(mapped.map(f => f.method));
        if (mapped.length > 0) {
          setActiveSubTab(mapped[0].method);
        }
      }
    } catch (err) {
      console.error('Failed to fetch xAI results:', err);
    }
  }

  async function fetchExtendedMeta() {
    try {
      console.log('Fetching extended metadata for model:', modelName, 'version:', modelVersion)
      const res = await getExtendedModelMetadata(modelName, modelVersion)
      console.log('Extended metadata response:', res)
      //also set the accepted file types somewhere around here // accepted_file_types from input_types
      //console.log(res.data.input_type_description.accepted_file_types)
      if (res.success) {
        setExtendedMeta(res.data)
        setExtMetaLoading(false)
      }
    } catch (err) {
      console.error('Failed to fetch metadata:', err)
    }
  }


  const activeXaiFile = xAIFiles.find(file => file.method === activeSubTab)

  const zoomXai = direction => {
    setXaiFitToView(false)
    setXaiZoom(previous => Math.min(4, Math.max(0.5, previous + direction * 0.25)))
  }

  const fitXaiToView = () => {
    setXaiZoom(1)
    setXaiFitToView(true)
  }

  return (
    <div className='main-multi-page-container main-theme-dark'>

      {/* LEFT PANEL - 33% */}
      <div className='main-multi-component-one main-theme-light rounded-4 p-3'>
        {extMetaLoading ? (
          <p>Loading model information...</p>
        ) : (<>
          <div className='d-flex align-items-baseline gap-2'>
            <h5 className='mb-0 text-break'>{modelName}</h5>
            <span className='text-muted flex-shrink-0'>v{modelVersion}</span>
          </div>
          <p className='experiment-identifier mt-2 mb-0'>
            <strong>Task ID:</strong> <code className='task-id'>{taskId}</code>
          </p>
          <hr />

          {/* Model quick info */}
          {/* <p className='mb-2'><strong>Author:</strong> {modelInfo?.author ?? '-'}</p> */}
          <p className='mb-2'><strong>Input:</strong> {extendedMeta?.input_type ?? '-'}</p>
          <p className='mb-2'><strong>Output:</strong> {extendedMeta?.output_type ?? '-'}</p>
          {!isBaselineModel && (<>
            <p className='mb-2'><strong>Input File type:</strong> {isDinoModel
              ? '.h5'
              : extendedMeta.input_type_description?.accepted_file_types?.length
                ? extendedMeta.input_type_description.accepted_file_types.join(', ')
              : '-'}</p>
            <p className='mb-2'><strong>Input File notes:</strong> {isDinoModel
              ? DINO_INPUT_NOTES
              : extendedMeta.input_type_description?.description || '-'}</p>
          </>)}
          {isFileInputModel && (
            <div className='original-input-summary rounded-3 mt-3'>
              <div className='original-input-summary-title'>Original Input</div>
              <div className='original-input-summary-body'>
                <span className='fw-semibold text-break'>{inputFileName || (isDinoModel ? 'HDF5 input file' : 'Image input file')}</span>
                <small className='text-muted'>
                  {isDinoModel ? 'Preview not available in browser' : 'Preview available in the Original Input tab'}
                </small>
              </div>
            </div>
          )}

          {isBaselineModel && baselineInputRows.length > 0 && (
            <div className='baseline-input-summary rounded-3 mt-3'>
              <div className='baseline-input-summary-title'>Patient Predictors</div>
              <table className='table mb-0 align-middle'>
                <thead>
                  <tr>
                    <th scope='col'>Input</th>
                    <th scope='col'>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {baselineInputRows.map(row => (
                    <tr key={row.field}>
                      <td className='fw-semibold'>{row.field}</td>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {isBaselineModel && inputLoadComplete && baselineInputRows.length === 0 && (
            <p className='small text-muted mt-3 mb-0'>Original input data is not available for this task.</p>
          )}

        </>
        )}
      </div>

      {/* RIGHT PANEL - 66% */}
      <div className='main-multi-component-two main-theme-light rounded-4 p-3 inference-results-panel'>
        {/* Tabs */}
        <div className='d-flex gap-3 mb-3'>
          {!showsInputInLeftPanel && (
            <span
              className={`tab-link ${activeTab === 'originalInput' ? 'active-link' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() => setActiveTab('originalInput')}>
              Original Input
            </span>
          )}
          <span
            className={`tab-link ${activeTab === 'inferenceResults' ? 'active-link' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('inferenceResults')}>
            Inference Results
          </span>
          <span
            className={`tab-link ${activeTab === 'xAIresults' ? 'active-link' : ''}`}
            style={{ cursor: 'pointer' }}
            onClick={() => setActiveTab('xAIresults')}>
            xAI
          </span>
          {activeTab === 'xAIresults' && (<>
            {availableXAI.length > 0 && (
              <div className='d-flex gap-3'>
                {availableXAI.map(method => (
                  <span
                    className={`tab-link ${activeSubTab === method ? 'active-link' : ''}`}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setActiveSubTab(method)}>
                    {method}
                  </span>
                ))}
              </div>
            )}
          </>)}
        </div>

        {/* Original Input display tab*/}
        {!showsInputInLeftPanel && activeTab === 'originalInput' && (
          <div className='content-controller' style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <div className='d-flex align-items-center justify-content-center flex-grow-1 overflow-hidden'>
            {inputFileUrl
              ? <img src={inputFileUrl} alt='Original input' style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
              : inputText
                ? <pre className='w-100 p-3 bg-light rounded overflow-auto'>{inputText}</pre>
                : inputFileName
                  ? <p className='text-muted'>{inputFileName} cannot be previewed in the browser.</p>
                  : <p className='text-muted'>No input to display.</p>}
            </div>
          </div>
        )}
        {/* Inference results tab */}
        {activeTab === 'inferenceResults' && (
          <div className='content-controller' style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
            {inferenceResultView === 'image' && inputFileUrl && inferenceFileUrl ? (
              <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%', maxHeight: '100%' }}>
                <img
                  src={inputFileUrl}
                  alt='Input'
                  style={{ display: 'block', maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                />
                <img
                  src={inferenceFileUrl}
                  alt='Segmentation'
                  style={{
                    position: 'absolute', top: 0, left: 0,
                    width: '100%', height: '100%',
                    objectFit: 'contain',
                    opacity: 0.7,
                    pointerEvents: 'none',
                  }}
                />
              </div>
            ) : inferenceResultView === 'baselineRisk' && baselineRisk !== null ? (
              <div className={isDinoModel ? 'dino-risk-result' : 'baseline-risk-result'}>
                <div className='baseline-risk-card'>
                <div className='baseline-risk-eyebrow'>Model prediction</div>
                <h3 className='baseline-risk-title'>
                  {modelName === 'scd-ecgdino'
                    ? 'Predicted 4-Year SCD Risk'
                    : modelName === 'scd-baseline-classification'
                      ? 'Predicted SCD Risk'
                      : 'Predicted AF Risk'}
                </h3>
                <div className='baseline-risk-value'>{(baselineRisk * 100).toFixed(1)}%</div>
                <div
                  className='baseline-risk-track'
                  role='progressbar'
                  aria-label={modelName === 'scd-ecgdino' ? '4-year SCD risk probability' : 'Class 1 probability'}
                  aria-valuemin='0'
                  aria-valuemax='100'
                  aria-valuenow={Math.round(baselineRisk * 100)}
                >
                  <div
                    className='baseline-risk-fill'
                    style={{ width: `${Math.min(100, Math.max(0, baselineRisk * 100))}%` }}
                  />
                </div>
                <div className='baseline-risk-scale'>
                  <span>0%</span>
                  <span>100%</span>
                </div>
                <div className='baseline-risk-caption'>
                  {modelName === 'scd-ecgdino' ? '4-year SCD risk probability' : 'Class 1 probability'}
                </div>
                </div>
                {isDinoModel && dinoSegmentRisks.length > 0 && (
                  <section className='dino-risk-chart-card' aria-labelledby='dino-risk-chart-title'>
                    <div className='dino-risk-chart-heading'>
                      <div>
                        <div className='baseline-risk-eyebrow'>Segment analysis</div>
                        <h4 id='dino-risk-chart-title'>Risk across the ECG sample</h4>
                      </div>
                      <span>{dinoSegmentRisks.length} risk {dinoSegmentRisks.length === 1 ? 'segment' : 'segments'}</span>
                    </div>
                    <ReactECharts
                      option={buildDinoRiskOption(dinoSegmentRisks)}
                      className='dino-risk-chart'
                      style={{ width: '100%', height: '20rem' }}
                    />
                  </section>
                )}
              </div>
            ) : inferenceResultView === 'chart' && Object.keys(finalChart).length > 0 ? (
              <ReactECharts option={finalChart} style={{ width: '100%', height: '100%' }} />
            ) : (
              <p className='text-muted'>No inference results.</p>
            )}
          </div>
        )}
        {/* xAI results display tab */}
        {activeTab === 'xAIresults' && (
          <div className='content-controller xai-content-controller'>
            {activeXaiFile ? (
              <div className={`xai-image-viewer ${xaiFullscreen ? 'is-fullscreen' : ''}`}>
                <div className='xai-viewer-toolbar' aria-label='xAI image controls'>
                  <button
                    type='button'
                    onClick={() => zoomXai(-1)}
                    disabled={!xaiFitToView && xaiZoom <= 0.5}
                    aria-label='Zoom out'
                    title='Zoom out'
                  >
                    <FaSearchMinus aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    className={xaiFitToView ? 'active' : ''}
                    onClick={fitXaiToView}
                    aria-label='Reset image view'
                    title='Reset image view'
                  >
                    Reset
                  </button>
                  <span className='xai-zoom-value'>{xaiFitToView ? 'Fit' : `${Math.round(xaiZoom * 100)}%`}</span>
                  <button
                    type='button'
                    onClick={() => zoomXai(1)}
                    disabled={!xaiFitToView && xaiZoom >= 4}
                    aria-label='Zoom in'
                    title='Zoom in'
                  >
                    <FaSearchPlus aria-hidden='true' />
                  </button>
                  <button
                    type='button'
                    onClick={() => setXaiFullscreen(previous => !previous)}
                    aria-label={xaiFullscreen ? 'Exit fullscreen' : 'Open fullscreen'}
                    title={xaiFullscreen ? 'Exit fullscreen' : 'Open fullscreen'}
                  >
                    {xaiFullscreen ? <FaCompress aria-hidden='true' /> : <FaExpand aria-hidden='true' />}
                  </button>
                </div>
                <div className='xai-viewer-viewport'>
                  <div
                    className={`xai-result-visual ${xaiFitToView ? 'fit-to-view' : 'zoomed'}`}
                    style={!xaiFitToView ? { width: `${xaiZoom * 100}%` } : undefined}
                  >
                    {inputFileUrl && (
                      <img src={inputFileUrl} alt='Input' className='xai-base-image' />
                    )}
                    <img
                      src={activeXaiFile.url}
                      alt={`${activeSubTab || 'xAI'} result`}
                      className={`xai-result-image ${inputFileUrl ? 'is-overlay' : ''}`}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className='text-muted'>No xAI results.</p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default InferenceResultsViewer
