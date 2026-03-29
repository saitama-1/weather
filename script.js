// --- CẤU HÌNH API KEYS ---
const KEYS = {
    openweather: 'YOUR_OPENWEATHER_KEY',
    weatherapi: 'YOUR_WEATHERAPI_KEY',
    tomorrow: 'YOUR_TOMORROW_KEY',
    weatherstack: 'YOUR_WEATHERSTACK_KEY'
};

// --- CÁC BIẾN DOM ---
const searchBtn = document.getElementById('searchBtn');
const cityInput = document.getElementById('cityInput');
const weatherResult = document.getElementById('weatherResult');
const errorMessage = document.getElementById('errorMessage');
const loading = document.getElementById('loading');
const tabBtns = document.querySelectorAll('.tab-btn');

const cityName = document.getElementById('cityName');
const weatherIcon = document.getElementById('weatherIcon');
const temperature = document.getElementById('temperature');
const description = document.getElementById('description');
const humidity = document.getElementById('humidity');
const windSpeed = document.getElementById('windSpeed');
const providerName = document.getElementById('providerName');

let currentProvider = 'openweather';

// --- SỰ KIỆN ---
searchBtn.addEventListener('click', () => {
    handleSearch();
});

cityInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        handleSearch();
    }
});

tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        tabBtns.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentProvider = btn.dataset.provider;
        
        // Nếu đã có tên thành phố thì tự động tải lại dữ liệu từ nguồn mới
        if (cityInput.value.trim()) {
            handleSearch();
        }
    });
});

function handleSearch() {
    const city = cityInput.value.trim();
    if (city) {
        getWeather(city);
    }
}

// --- LOGIC CHÍNH ---
async function getWeather(city) {
    showLoading(true);
    hideError();
    weatherResult.classList.add('hidden');

    try {
        let data;
        switch (currentProvider) {
            case 'openweather':
                data = await fetchOpenWeather(city);
                break;
            case 'openmeteo':
                data = await fetchOpenMeteo(city);
                break;
            case 'weatherapi':
                data = await fetchWeatherAPI(city);
                break;
            case 'tomorrow':
                data = await fetchTomorrowIO(city);
                break;
            case 'weatherstack':
                data = await fetchWeatherStack(city);
                break;
            default:
                throw new Error('Nguồn dữ liệu không hợp lệ');
        }

        if (data) {
            displayWeather(data);
        }
    } catch (error) {
        showError(error.message);
        console.error(error);
    } finally {
        showLoading(false);
    }
}

// --- CÁC HÀM FETCH RIÊNG BIỆT ---

// 1. OpenWeatherMap
async function fetchOpenWeather(city) {
    if (KEYS.openweather === 'YOUR_OPENWEATHER_KEY') throw new Error('Thiếu API Key cho OpenWeather');
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${KEYS.openweather}&units=metric&lang=vi`;
    const res = await fetch(url);
    const json = await res.json();
    if (!res.ok) throw new Error(json.message);
    
    return {
        name: `${json.name}, ${json.sys.country}`,
        temp: Math.round(json.main.temp),
        desc: json.weather[0].description,
        humidity: json.main.humidity,
        wind: (json.wind.speed * 3.6).toFixed(1),
        icon: `https://openweathermap.org/img/wn/${json.weather[0].icon}@2x.png`,
        provider: 'OpenWeatherMap'
    };
}

// 2. Open-Meteo (Cần Geocoding trước)
async function fetchOpenMeteo(city) {
    // Bước 1: Lấy tọa độ
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=vi&format=json`;
    const geoRes = await fetch(geoUrl);
    const geoJson = await geoRes.json();
    
    if (!geoJson.results || geoJson.results.length === 0) throw new Error('Không tìm thấy tọa độ thành phố');
    const { latitude, longitude, name, country } = geoJson.results[0];

    // Bước 2: Lấy thời tiết
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m`;
    const res = await fetch(url);
    const json = await res.json();

    // Map weather code sang mô tả đơn giản (rút gọn)
    const codes = { 0: 'Trời quang', 1: 'Ít mây', 2: 'Bán u ám', 3: 'U ám', 45: 'Sương mù', 61: 'Mưa nhẹ', 95: 'Dông' };
    
    return {
        name: `${name}, ${country || ''}`,
        temp: Math.round(json.current.temperature_2m),
        desc: codes[json.current.weather_code] || 'Không xác định',
        humidity: json.current.relative_humidity_2m,
        wind: json.current.wind_speed_10m,
        icon: 'https://openweathermap.org/img/wn/01d@2x.png', // Open-Meteo không có icon URL trực tiếp dễ dùng
        provider: 'Open-Meteo (No Key)'
    };
}

// 3. WeatherAPI.com
async function fetchWeatherAPI(city) {
    if (KEYS.weatherapi === 'YOUR_WEATHERAPI_KEY') throw new Error('Thiếu API Key cho WeatherAPI');
    const url = `https://api.weatherapi.com/v1/current.json?key=${KEYS.weatherapi}&q=${city}&lang=vi`;
    const res = await fetch(url);
    const json = await res.json();
    if (!res.ok) throw new Error(json.error.message);

    return {
        name: `${json.location.name}, ${json.location.country}`,
        temp: Math.round(json.current.temp_c),
        desc: json.current.condition.text,
        humidity: json.current.humidity,
        wind: json.current.wind_kph,
        icon: `https:${json.current.condition.icon}`,
        provider: 'WeatherAPI.com'
    };
}

// 4. Tomorrow.io
async function fetchTomorrowIO(city) {
    if (KEYS.tomorrow === 'YOUR_TOMORROW_KEY') throw new Error('Thiếu API Key cho Tomorrow.io');
    const url = `https://api.tomorrow.io/v4/weather/realtime?location=${city}&apikey=${KEYS.tomorrow}&units=metric`;
    const res = await fetch(url);
    const json = await res.json();
    if (!res.ok) throw new Error('Lỗi từ Tomorrow.io');

    return {
        name: json.data.location.name,
        temp: Math.round(json.data.values.temperature),
        desc: 'Xem chi tiết tại nguồn', // Tomorrow dùng mã số phức tạp cho condition
        humidity: json.data.values.humidity,
        wind: (json.data.values.windSpeed * 3.6).toFixed(1),
        icon: 'https://openweathermap.org/img/wn/02d@2x.png',
        provider: 'Tomorrow.io'
    };
}

// 5. Weatherstack (Lưu ý: Free tier chỉ hỗ trợ http)
async function fetchWeatherStack(city) {
    if (KEYS.weatherstack === 'YOUR_WEATHERSTACK_KEY') throw new Error('Thiếu API Key cho Weatherstack');
    const url = `http://api.weatherstack.com/current?access_key=${KEYS.weatherstack}&query=${city}`;
    // Lưu ý: Có thể bị trình duyệt chặn nếu trang của bạn chạy https
    const res = await fetch(url);
    const json = await res.json();
    if (json.error) throw new Error(json.error.info);

    return {
        name: `${json.location.name}, ${json.location.country}`,
        temp: json.current.temperature,
        desc: json.current.weather_descriptions[0],
        humidity: json.current.humidity,
        wind: json.current.wind_speed,
        icon: json.current.weather_icons[0],
        provider: 'Weatherstack'
    };
}

// --- HIỂN THỊ ---
function displayWeather(data) {
    cityName.textContent = data.name;
    temperature.textContent = data.temp;
    description.textContent = data.desc;
    humidity.textContent = data.humidity;
    windSpeed.textContent = data.wind;
    weatherIcon.src = data.icon;
    providerName.textContent = data.provider;
    
    weatherResult.classList.remove('hidden');
}

function showLoading(show) {
    if (show) loading.classList.remove('hidden');
    else loading.classList.add('hidden');
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}
