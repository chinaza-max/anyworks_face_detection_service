
const express = require('express');
const bodyParser = require('body-parser');
const { loadModels, detectFace } = require('./faceDetector');

/*
  const testUrls = [
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740438988/avatar_phzyrn.jpg',      // Single human face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310192/cartoon2_grrysd.jpg',     // Cartoon face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310004/double_in6tn7.jpg',      // Multiple faces
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740400115/official_vbhxec.jpg',        // No faces
    'https://example.com/invalid-url.jpg',    
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754313622/chinaza_gmwmdw.jpg',
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h3_caa6g8.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h5_fakvwt.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h4_ce8oar.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-hu_goeyek.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h2_v06x0d.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h_vtptzq.jpg",
    "https://anyworks-bucket.s3.amazonaws.com/profile/1742309870195_scaled_IMG_20240511_200042_890.jpg"
  ]; */


  const testUrls = [
    /*
    "https://anyworks-bucket.s3.amazonaws.com/display_picture/1741252425288_1002584166.jpg",
    "https://anyworks-bucket.s3.amazonaws.com/display_picture/1741618794877_image_picker_D1D9D7DC-CB44-4130-A1A8-BB247995D0B3-4674-0000015784632BC5.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754313622/chinaza_gmwmdw.jpg",
     'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740438988/avatar_phzyrn.jpg',      // Single human face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310192/cartoon2_grrysd.jpg',     // Cartoon face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310004/double_in6tn7.jpg',      // Multiple faces
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740400115/official_vbhxec.jpg',        // No faces
    'https://example.com/invalid-url.jpg',    
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754313622/chinaza_gmwmdw.jpg',
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h3_caa6g8.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h5_fakvwt.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h4_ce8oar.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-hu_goeyek.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h2_v06x0d.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h_vtptzq.jpg",
    "https://anyworks-bucket.s3.amazonaws.com/profile/1742309870195_scaled_IMG_20240511_200042_890.jpg"*/
    "https://anyworks-bucket.s3.amazonaws.com/user-dp/65c3c87b27ddf48544a1c6601.jpg"
  ];

/*
(async () => {

  await loadModels();
  for (const url of testUrls) {
      console.log("starts detecting face for url: ", url);

    const result = await detectFace(url);
    console.log(result);
  }
})();
*/

const app = express();
const PORT = 9007;

/*
  const testUrls = [
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740438988/avatar_phzyrn.jpg',      // Single human face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310192/cartoon2_grrysd.jpg',     // Cartoon face
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754310004/double_in6tn7.jpg',      // Multiple faces
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1740400115/official_vbhxec.jpg',        // No faces
    'https://example.com/invalid-url.jpg',    
    'https://res.cloudinary.com/dvznn9s4g/image/upload/v1754313622/chinaza_gmwmdw.jpg',
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h3_caa6g8.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h5_fakvwt.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h4_ce8oar.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-hu_goeyek.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h2_v06x0d.jpg",
    "https://res.cloudinary.com/dvznn9s4g/image/upload/v1754314648/car-h_vtptzq.jpg",
    "https://anyworks-bucket.s3.amazonaws.com/profile/1742309870195_scaled_IMG_20240511_200042_890.jpg"
  ];
*/


app.use(bodyParser.json());

app.post('/api/detect-face', async (req, res) => {
  const { imageUrl } = req.body;

  if (!imageUrl) {
    return res.status(400).json({ error: 'imageUrl is required in body' });
  }

  try {
    const result = await detectFace(imageUrl);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, async () => {
  await loadModels();
  console.log(`Face detection API running at http://localhost:${PORT}`);
});

