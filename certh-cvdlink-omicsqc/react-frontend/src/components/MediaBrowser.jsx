import React, { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { getAllImages, getAllVideos, getVideoById, getImageById, deleteVideoById, deleteImageById, getAllGroundtruthsNoData, bindGTtoMedia, unbindGTtoMedia, getAllMyImages, getAllMyVideos, markVideoForDelete, markImageForDelete, createGroundtruth, deleteGT, getAllDatasets, getVideosByDataset, getImagesByDataset, getDatasetCounts } from '../services/apiservice';
import { useNavigate, useParams, useLocation } from 'react-router-dom';

import MediaCard from './MediaCard';
import MediaList from './MediaList';
import placeHolderImg from '../images/ARgraphic.jpg'
import { MediaPreviewModal, DeleteConfirmModal, AlertModal } from './ModalLibrary';


function MediaBrowser() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { datasetName } = useParams();
    const location = useLocation()
    const datasetFromState = location.state?.dataset

    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState('videos');
    const [selectedMediaId, setSelectedMediaId] = useState('')

    const [showPopUp, setshowPopUp] = useState(false)
    const [showPreviewPopUp, setShowPreviewPopUp] = useState(false)
    const [popUpTitle, setPopUpTitle] = useState('')
    const [popUpMessage, setPopUpMessage] = useState('')

    const [deleteConfirmMessage, setDeleteConfirmMessage] = useState('')
    const [showDeleteModal, setShowDeleteModal] = useState(false)

    const [selectedMedia, setSelectedMedia] = useState(null);
    const [previewUrl, setPreviewUrl] = useState('');
    const [activeMediaType, setActiveMediaType] = useState('videos')

    const [showEditGroundtruth, setShowEditGroundtruth] = useState(false)
    const [allGTdata, setAllGTdata] = useState([])
    const [gtListLoaded, setGtListLoaded] = useState(false)
    const [selectedGTid, setSelectedGTid] = useState('')

    const [statusMessage, setStatusMessage] = useState('')
    const [isUploading, setIsUploading] = useState(false)

    const [toggleFullMediaViewFlag, setToggleFullMediaFlag] = useState(false)
    const [mediaHasPreview, setMediaHasPreview] = useState(false)

    const [switchIsChecked, setSwitchIsChecked] = useState(false)
    const [switchMessage, setSwitchMessage] = useState('Previews')

    const [dataToShow, setDataToShow] = useState([])

    const [headerMessage, setHeaderMessage] = useState('Datasets')

    const [videoDatasetCount, setVideoDatasetCount] = useState(0)
    const [imageDatasetCount, setImageDatasetCount] = useState(0)

    const listViewTableHeaders = ['#', 'Submitted At', 'File', 'Description', 'Uploaded At', 'Groundtruth', 'Action']

    useEffect(() => {
        document.title = "Full Page Example";
        console.log(user)
        console.log('datasetName', datasetName, 'datasetState', datasetFromState)
        if (datasetName) {
            //fetch by dataset
            console.log('datasetName exists:', datasetName)
            if (datasetFromState) {
                console.log('datasetfromState exists:', datasetFromState)
                showVideosByDataset(datasetFromState)
            } else {
                //handle direct url visits etc
                //maybe grab by name search load
                navigate('/media');

            }
        } else {
            //fetch datasets
            console.log('initial load, ds empty')
            initialLoad()
        }
    }, [datasetName]);

    async function initialLoad() {
        const datasets = await getAllDatasets()
        setImageDatasetCount(0)
        setVideoDatasetCount(0)
        setHeaderMessage('Datasets')
        setDataToShow(datasets)
        setLoading(false)
    }

    async function getMediaByDataset(dataset) {
        const req = await getVideosByDataset(dataset._id)
        console.log('got:', req)
        await datasetCounts(dataset._id)
        setDataToShow(req)
        setHeaderMessage(dataset.title)
        setActiveMediaType('videos')
        setActiveTab('videos')
        setLoading(false)
    }


    async function showVideosByDataset(dataset) {
        setLoading(true)
        const req = await getVideosByDataset(dataset._id)
        console.log('got:', req)
        await datasetCounts(dataset._id)
        setDataToShow(req)
        setActiveTab('videos')
        setHeaderMessage(dataset.title)
        setLoading(false)
    }

    async function showImagesByDataset(dataset) {
        setLoading(true)
        const req = await getImagesByDataset(dataset._id)
        console.log('got:', req)
        setDataToShow(req)
        await datasetCounts(dataset._id)
        setActiveTab('images')
        setLoading(false)
    }



    async function getDataToShow(mediaType) {
        setActiveTab(mediaType)
        if (mediaType === 'videos') {
            let videos
            if (user.roles.includes('TRAINER')) {
                videos = await getAllMyVideos()
            } else if (user.roles.includes('ADMIN') || user.roles.includes('TRAINEE')) {
                videos = await getAllVideos()
            }
            setDataToShow(videos)
            setActiveMediaType(mediaType)
            setLoading(false)

        } else if (mediaType === 'images') {
            let images
            if (user.roles.includes('TRAINER')) {
                images = await getAllMyImages()
            } else if (user.roles.includes('ADMIN') || user.roles.includes('TRAINEE')) {
                images = await getAllImages()
            }
            setDataToShow(images)
            setActiveMediaType(mediaType)
            setLoading(false)
        }
    }

    const handleMediaDelete = (mediaObject) => {
        setSelectedMediaId(mediaObject._id)
        setShowDeleteModal(true)
    }

    function popUpHandler(title, message) {
        setPopUpTitle(title)
        setPopUpMessage(message)
        setshowPopUp(true)
    }

    async function getGroundtruthList() {
        //wait all GT data reponse
        //set state
        setGtListLoaded(false)
        const req = await getAllGroundtruthsNoData()
        if (req.data) {
            setAllGTdata(req.data)
            setSelectedGTid(req.data[0]._id)
        }
        setGtListLoaded(true)
        console.log(req)
    }

    async function bindGTCall(id) {
        await bindGTtoMedia(id, selectedMediaId)
        // await getGroundtruthList()
        await getDataToShow(activeTab)
        await refreshSelectedMediaInfo(selectedMediaId);
    }

    async function unbindGTCall(id) {
        await unbindGTtoMedia(id, selectedMediaId)
        // await getGroundtruthList()
        await getDataToShow(activeTab)
        await refreshSelectedMediaInfo(selectedMediaId);

    }

    async function deleteGTCall(id) {
        await deleteGT(id)
        // await getGroundtruthList()
        await getDataToShow(activeTab)
        await refreshSelectedMediaInfo(selectedMediaId);
        await getGroundtruthList()
    }

    async function handleMediaObjectDeleteSubmit() {
        //should really be password protected...maybe in the future ^_^
        if (deleteConfirmMessage === 'DELETE') {
            //Must make the end point and hook the call
            try {
                if (activeMediaType === 'videos') {
                    if (user.roles.includes('ADMIN')) {
                        await deleteVideoById(selectedMediaId)
                    } else if (user.roles.includes('TRAINER')) {
                        await markVideoForDelete(selectedMediaId)
                    }
                } else if (activeMediaType === 'images') {
                    if (user.roles.includes('ADMIN')) {
                        await deleteImageById(selectedMediaId)
                    } else if (user.roles.includes('TRAINER')) {
                        await markImageForDelete(selectedMediaId)
                    }

                }
                getDataToShow(activeMediaType)
                setShowDeleteModal(false)
                popUpHandler('Success', 'Media file deleted successfully!')
                setDeleteConfirmMessage('')
            } catch (error) {
                console.log(error)
                setShowDeleteModal(false)
                popUpHandler('Failure', 'An error occured with the server while deleting the media file')
                setDeleteConfirmMessage('')
            }

        }
    }

    async function refreshSelectedMediaInfo(id) {
        try {
            let mediaInfo;
            if (activeTab === 'videos') {
                const allVideos = await getAllVideos();
                mediaInfo = allVideos.find(v => v._id === id);
            } else if (activeTab === 'images') {
                const allImages = await getAllImages();
                mediaInfo = allImages.find(i => i._id === id);
            }

            if (mediaInfo) {
                setSelectedMedia(mediaInfo);
            }
        } catch (error) {
            console.error('Error refreshing media metadata:', error);
        }
    }


    const handleFileChange = async (e) => {
        const file = e.target.files[0];
        if (!file) { return }
        if (file.type !== 'application/json') {
            setStatusMessage({ type: 'error', text: 'Please upload a valid JSON file.' });
            return;
        }
        const reader = new FileReader();
        reader.onload = async (event) => {
            try {
                const parsed = JSON.parse(event.target.result)
                setGroundTruthFile(file)
                setStatusMessage({ type: 'success', text: 'Valid file, uploading...' });
                const success = await createGroundtruth({ title: file.name, data: JSON.stringify(parsed), mediaId: selectedMediaId || null });

                if (success) {
                    setStatusMessage({ type: 'success', text: 'Groundtruth created successfully.' });
                    await getDataToShow(activeTab)
                    await refreshSelectedMediaInfo(selectedMediaId);
                    await getGroundtruthList();
                } else {
                    setStatusMessage({ type: 'error', text: 'Upload failed. Check server logs.' });
                }
            } catch (error) {
                setGroundTruthFile(null)
                setStatusMessage({ type: 'error', text: 'Invalid JSON format.' });
                console.log('Invalid JSON', error)
            }

        }
        reader.readAsText(file)
    }



    async function handleMediaSelect(mediaObject) {
        setSelectedMediaId(mediaObject._id);
        setSelectedMedia(mediaObject);
        setShowPreviewPopUp(true);
        try {
            if (mediaObject.previewBase64) {
                setPreviewUrl(mediaObject.previewBase64)
                setMediaHasPreview(true)
            } else if (!mediaObject.previewBase64 && activeTab === 'videos') {
                const mediaurl = await getVideoById(mediaObject._id)
                setPreviewUrl(mediaurl)
            } else {
                const mediaurl = await getImageById(mediaObject._id)
                setPreviewUrl(mediaurl)
                setMediaHasPreview(false);
            }
        } catch (error) {
            console.error('Error fetching media preview:', error);
            setPreviewUrl('');
            setMediaHasPreview(false);
        }
    }

    function trimAfterDotInLast5(str) {
        const lastFive = str.slice(-5);
        const dotIndex = lastFive.lastIndexOf(".");

        if (dotIndex === -1) return str; // No dot in last 5 chars, return original

        const cutPosition = str.length - 5 + dotIndex;
        return str.slice(0, cutPosition); // Trim from dot onward
    }

    function getSortedArray(arrayToSort, selectedIds, keyToSort) {
        return [...arrayToSort].sort((a, b) => {
            const aSelected = selectedIds.includes(a._id);
            const bSelected = selectedIds.includes(b._id);

            if (aSelected !== bSelected) {
                return aSelected ? -1 : 1; // Put selected entries first
            }

            const valA = a[keyToSort];
            const valB = b[keyToSort];

            // Basic ascending sort on the key
            return valA > valB ? 1 : valA < valB ? -1 : 0;
        });
    }


    async function handleViewFullMedia() {
        setPreviewUrl('')
        try {
            if (activeTab === 'videos') {
                const mediaurl = await getVideoById(selectedMediaId)
                setPreviewUrl(mediaurl)
                setToggleFullMediaFlag(true)
            } else {
                const mediaurl = await getImageById(selectedMediaId)
                setPreviewUrl(mediaurl)
                setToggleFullMediaFlag(true)
            }
        } catch (error) {
            console.error('Error fetching media preview:', error);
            setPreviewUrl('');
        }
    }

    function cleanupPreviewModal() {
        setShowPreviewPopUp(false);
        setSelectedMediaId('');
        setSelectedMedia(null);
        setPreviewUrl('');
        setShowEditGroundtruth(false);
        setStatusMessage('');
        setMediaHasPreview(false);
        setToggleFullMediaFlag(false);
    }

    function handleSwitchChange(e) {
        setSwitchIsChecked(e.target.checked)
        setSwitchMessage(switchIsChecked ? 'Previews' : 'List');
    }



    async function datasetCounts(id) {
        const counts = await getDatasetCounts(id)
        console.log('counts', counts)
        setVideoDatasetCount(counts.videoCount)
        setImageDatasetCount(counts.imageCount)
    }

    async function handleButtonBack() {
        navigate('/media');
    }


    const handleClickByRole = (item) => {
        if (user.roles.includes('ADMIN') || user.roles.includes('TRAINER')) {
            handleTrainerAdminClick(item);
        } else if (user.roles.includes('TRAINEE')) {
            handleTraineeClick(item);
        }
    };

    function handleTraineeClick(item) {
        navigate('/training/exercise', { state: { mediaDetails: item, dataset: headerMessage, function: 'TRAIN' } });
    }

    function sanitizeUrl(url){
        return url.toLowerCase().replace(/\s+/g, '-');
    }

    function handleTrainerAdminClick(item){
        const urlSafeTitle = sanitizeUrl(item.title)
        navigate(`/media/manage/${urlSafeTitle}`, { state: { mediaDetails: item, dataset: headerMessage, function: 'TRAIN' } });
    }

    function handleDatasetClick(dataset) {
        const urlSafeTitle = sanitizeUrl(dataset.title)
        navigate(`/media/${urlSafeTitle}`, { state: { dataset: dataset } });
    }

    return (
        <div className='mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray' style={{ width: '98%', minHeight: '89vh' }}>
            <h3 className="mb-4 text-center text-dark">Full Page Example</h3>
        </div>
    )


    // if (loading) {
    //     return (<div className='mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray' style={{ width: '96%', minHeight: '80vh' }}>
    //         <h3 className="mb-4 text-center text-dark">Loading data, please wait.</h3>
    //         <hr className="my-4 opacity-50" />
    //     </div>
    //     )
    // }

    // return (
    //     <div className='mx-auto my-4 p-4 rounded-4 shadow-lg bg-background-gray' style={{ width: '96%', minHeight: '80vh' }}>
    //         <h3 className="mb-4 text-center text-dark">{headerMessage}</h3>

    //         {!datasetName ? (
    //             // When dataset is NOT clicked: Show dataset cards
    //             <div className="d-flex flex-wrap gap-3 justify-content-center mb-4">
    //                 {dataToShow.map(dataset => (
    //                     <MediaCard
    //                         key={dataset._id}
    //                         title={dataset.title}
    //                         description={dataset.description}
    //                         image={placeHolderImg}
    //                         onClick={() => handleDatasetClick(dataset)}
    //                     />
    //                 ))}
    //             </div>
    //         ) : (
    //             // When dataset IS clicked: Show tabs, view mode toggle, and content
    //             <div>
    //                 {/* View toggle */}
    //                 <div className="d-flex align-items-center gap-3 mb-3">
    //                     <button className="btn btn-sm btn-loginlogout" onClick={() => handleButtonBack()}><i className="bi bi-arrow-left"></i></button>

    //                     <div className="form-check form-switch text-dark d-flex align-items-center">
    //                         <input
    //                             className="form-check-input me-2"
    //                             type="checkbox"
    //                             id="checkNativeSwitch"
    //                             checked={switchIsChecked}
    //                             onChange={handleSwitchChange}
    //                         />
    //                         <label className="form-check-label mb-0" htmlFor="checkNativeSwitch">
    //                             {switchMessage}
    //                         </label>
    //                     </div>
    //                 </div>


    //                 <hr className="my-1 opacity-50" />

    //                 {/* Tabs for video/image */}
    //                 <ul className="nav nav-tabs mb-3">
    //                     <li className="nav-item">
    //                         <button
    //                             className={`nav-link tab-link ${activeTab === 'videos' ? 'active-link' : ''}`}
    //                             onClick={() => showVideosByDataset(datasetFromState)}
    //                         >
    //                             Videos ({videoDatasetCount})
    //                         </button>
    //                     </li>
    //                     <li className="nav-item">
    //                         <button
    //                             className={`nav-link tab-link ${activeTab === 'images' ? 'active-link' : ''}`}
    //                             onClick={() => showImagesByDataset(datasetFromState)}
    //                         >
    //                             Images ({imageDatasetCount})
    //                         </button>
    //                     </li>
    //                 </ul>

    //                 {/* Conditional view: list or cards */}
    //                 <div className="text-dark">
    //                     {dataToShow.length === 0 ? (
    //                         <p className="text-center">No media found for this dataset.</p>
    //                     ) : switchIsChecked ? (
    //                         <div className="table-responsive" style={{ overflowY: 'auto', maxHeight: '78vh' }}>
    //                             <MediaList
    //                                 dataList={dataToShow}
    //                                 onSelect={handleClickByRole}
    //                                 {...((user.roles.includes('ADMIN') || user.roles.includes('TRAINER')) && { onDelete: handleMediaDelete })}
    //                                 tableHeaders={listViewTableHeaders}
    //                             />
    //                         </div>
    //                     ) : (
    //                         <div className="d-flex flex-wrap gap-3 justify-content-center mb-4">
    //                             {dataToShow.map(item => (
    //                                 <MediaCard
    //                                     key={item._id}
    //                                     title={item.title}
    //                                     description={item.description}
    //                                     image={item.previewBase64 || item.imageBase64}
    //                                     onClick={() => handleClickByRole(item)}
    //                                     models={item?.groundtruthid?.length ?? '-'}
    //                                 />
    //                             ))}
    //                         </div>
    //                     )}
    //                 </div>
    //             </div>
    //         )}
    //         {/* <MediaPreviewModal
    //             show={showPreviewPopUp}
    //             onClose={cleanupPreviewModal}
    //             media={selectedMedia}
    //             activeTab={activeTab}
    //             previewUrl={previewUrl}
    //             mediaHasPreview={mediaHasPreview}
    //             toggleFullMediaViewFlag={toggleFullMediaViewFlag}
    //             onViewFullMedia={handleViewFullMedia}
    //             user={user}
    //             showEditGroundtruth={showEditGroundtruth}
    //             onToggleEditGroundtruth={() => { setShowEditGroundtruth(true); getGroundtruthList(); }}
    //             allGTdata={allGTdata}
    //             gtListLoaded={gtListLoaded}
    //             getSortedArray={getSortedArray}
    //             trimAfterDotInLast5={trimAfterDotInLast5}
    //             onBindGT={bindGTCall}
    //             onUnbindGT={unbindGTCall}
    //             onDeleteGT={deleteGTCall}
    //             statusMessage={statusMessage}
    //             onFileChange={handleFileChange}
    //             isUploading={isUploading}
    //             onNavigateToCreator={() => navigate('/gtcreator', { state: { mediaDetails: selectedMedia } })}
    //         />

    //         <DeleteConfirmModal
    //             show={showDeleteModal}
    //             onClose={() => { setShowDeleteModal(false); setDeleteConfirmMessage(''); }}
    //             onConfirm={handleMediaObjectDeleteSubmit}
    //             confirmMessage={deleteConfirmMessage}
    //             onConfirmMessageChange={(e) => setDeleteConfirmMessage(e.target.value)}
    //         />


    //         <AlertModal
    //             show={showPopUp}
    //             onClose={() => setshowPopUp(false)}
    //             title={popUpTitle}
    //             message={popUpMessage}
    //         /> */}
    //     </div>


    // );
}

export default MediaBrowser




