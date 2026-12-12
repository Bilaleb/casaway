import { TAXI_FILTERS, METERS_PER_KILOMETER } from './constants.js'

export const STATIONS = [
  { id: 1, name: 'Place de la Concorde (L-Hammam / Bd Lalla Yacout)', district: 'Centre Ville', coordinates: [33.5912, -7.6134], taxiType: 'Grand Taxi', destinations: ['Oulfa', 'Maarif', 'Ain Diab'] },
  { id: 2, name: 'Dépôt Casa-Port', district: 'Casa-Port', coordinates: [33.6002, -7.6119], taxiType: 'Grand & Petit Taxi', destinations: ['Ain Sebaa', 'Sidi Bernoussi', 'Mohammedia'] },
  { id: 3, name: 'Dépôt Casa-Voyageurs', district: 'Casa-Voyageurs', coordinates: [33.5892, -7.5891], taxiType: 'Grand & Petit Taxi', destinations: ['Centre Ville', 'Hay Mohammadi', 'Derb Sultan'] },
  { id: 4, name: 'Dépôt Garage Allal (Derb Sultan)', district: 'Derb Sultan', coordinates: [33.5715, -7.6045], taxiType: 'Grand Taxi', destinations: ['Mediouna', 'Tit Mellil', 'Bouskoura'] },
  { id: 5, name: 'Dépôt Rond-Point Bachkou', district: 'Bachkou', coordinates: [33.5583, -7.6251], taxiType: 'Grand Taxi', destinations: ['Near University', 'Oulfa', 'Sidi Maalouf'] },
  { id: 6, name: 'Dépôt L-Oulfa (Terminus / Bd Moulay Rachid)', district: 'Oulfa', coordinates: [33.5511, -7.6698], taxiType: 'Grand Taxi', destinations: ['Centre Ville', 'Maarif', 'Errahma'] },
  { id: 7, name: 'Dépôt Sidi Bernoussi (Bd Imam Ali)', district: 'Sidi Bernoussi', coordinates: [33.6085, -7.5214], taxiType: 'Grand Taxi', destinations: ['Mohammedia', 'Tit Mellil', 'Casa-Port'] },
  { id: 8, name: 'Dépôt Ain Sebaa (L-Gara / Near Train Station)', district: 'Ain Sebaa', coordinates: [33.6068, -7.5452], taxiType: 'Grand Taxi', destinations: ['Sidi Bernoussi', 'Centre Ville'] },
  { id: 9, name: 'Dépôt Maarif (Bd Bir Anzarane / Twin Center)', district: 'Maarif', coordinates: [33.5824, -7.6361], taxiType: 'Petit Taxi & Grand Taxi Hub', destinations: ['Grand taxi hub', 'Twin Center', 'Ain Diab'] },
  { id: 10, name: 'Dépôt Hay Hassani (SOUK / Terminus)', district: 'Hay Hassani', coordinates: [33.5602, -7.6582], taxiType: 'Grand Taxi', destinations: ['Oulfa', 'Lissasfa', 'Maarif'] },
  { id: 11, name: "Dépôt Lissasfa (Route d'El Jadida / Rond Point)", district: 'Lissasfa', coordinates: [33.5341, -7.6781], taxiType: 'Grand Taxi', destinations: ['Azemmour', 'Had Soualem', 'Errahma'] },
  { id: 12, name: 'Dépôt Derb Omar / Bd Mohammed V', district: 'Derb Omar', coordinates: [33.5938, -7.6087], taxiType: 'Petit Taxi & Regional Grand Taxi', destinations: ['Centre Ville', 'Casa-Voyageurs', 'Regional routes'] },
  { id: 13, name: 'Dépôt Sidi Moumen (Terminus Tramway Anassi)', district: 'Sidi Moumen', coordinates: [33.5871, -7.5023], taxiType: 'Grand Taxi', destinations: ['Bernoussi', 'Tit Mellil'] },
  { id: 14, name: 'Dépôt Hay Mohammadi (Place Bouchentouf / Bd Ali Yata)', district: 'Hay Mohammadi', coordinates: [33.5921, -7.5658], taxiType: 'Grand Taxi', destinations: ['Casa-Voyageurs', 'Sidi Bernoussi'] },
  { id: 15, name: 'Dépôt Sbata (Rond Point Jamila)', district: 'Sbata', coordinates: [33.5542, -7.5681], taxiType: 'Grand Taxi', destinations: ['Garage Allal', 'Derb Sultan', 'Ain Chock'] },
  { id: 16, name: 'Dépôt Ain Chock (Bd Baghdad / Near Faculté)', district: 'Ain Chock', coordinates: [33.5488, -7.6012], taxiType: 'Grand Taxi', destinations: ['Bachkou', 'Derb Sultan', 'Sidi Maalouf'] },
  { id: 17, name: 'Dépôt Errahma (Ville Nouvelle / Main Roundabout)', district: 'Errahma', coordinates: [33.5124, -7.7115], taxiType: 'Grand Taxi', destinations: ['Oulfa', 'Lissasfa'] },
  { id: 18, name: 'Dépôt Tit Mellil (Centre)', district: 'Tit Mellil', coordinates: [33.5540, -7.4812], taxiType: 'Regional Grand Taxi', destinations: ['Garage Allal', 'Bernoussi'] },
  { id: 19, name: 'Dépôt Sidi Maalouf (Near Technopark)', district: 'Sidi Maalouf', coordinates: [33.5421, -7.6385], taxiType: 'Grand Taxi', destinations: ['Bachkou', 'Shorex', 'Zenith'] },
  { id: 20, name: 'Dépôt Sidi Bernoussi - Tram Terminus', district: 'Sidi Bernoussi', coordinates: [33.6152, -7.5089], taxiType: 'Grand Taxi', destinations: ['Zone Industrielle', 'Mohammedia'] },
  { id: 21, name: 'Depot Le Mdakra (Derb El Kabir / Mers Sultan)', district: 'Mers Sultan', coordinates: [33.5803, -7.5651], taxiType: 'Grand Taxi', destinations: ['Garage Allal', 'Lalla Meryem', 'Sbata', 'Ben M\'sik', 'Sidi Othmane', 'Mediouna'] },
  { id: 22, name: "L'Hay Sina3i (Zone Industrielle Sidi Moumen / Near Attacharouk)", district: 'Sidi Moumen', coordinates: [33.5752, -7.5250], taxiType: 'Grand Taxi', destinations: ['Sbit (Tit Mellil / Route de Rabat)', 'Sidi Bernoussi', 'Ain Sebaa', 'Hay Mohammadi'] },
  { id: 23, name: 'Depot Lissasfa (Rond-Point Lissasfa / Terminus Tramway)', district: 'Lissasfa', coordinates: [33.5335, -7.6702], taxiType: 'Grand Taxi', destinations: ['Errahma (Ville Nouvelle)', 'Had Soualem', 'Dar Bouazza', 'Bouskoura', 'Hay Hassani'] },
  { id: 24, name: "Depot L'Oulfa (Terminus / Souk L'Oulfa)", district: 'Oulfa', coordinates: [33.5542, -7.6894], taxiType: 'Grand Taxi', destinations: ['Place de la Concorde (L-Hammam)', 'Maarif', 'Rond-Point Bachkou', 'Errahma'] },
  { id: 25, name: 'Depot Hay Hassani (Near Marjane Hay Hassani)', district: 'Hay Hassani', coordinates: [33.5749, -7.6806], taxiType: 'Grand Taxi', destinations: ['Maarif', 'Centre Ville', 'Lissasfa', 'Errahma'] },
  { id: 26, name: 'Place Maréchal / Place des Nations Unies (Near Hyatt Regency)', district: 'Centre Ville', coordinates: [33.5952, -7.6195], taxiType: 'Grand Taxi', destinations: ['Ain Diab (Corniche)', 'Maarif', 'Bourgogne', 'Hay Hassani', 'Sidi Bernoussi'] },
  { id: 27, name: "Madina L'9edima (Bab Marrakech / Near Four Seasons & Corniche Access)", district: 'Medina', coordinates: [33.5970, -7.6178], taxiType: 'Grand Taxi', destinations: ['Ain Diab (Corniche / Four Seasons)', 'Phare d\'El Hank', 'Bourgogne', 'Casa-Port'] },
  { id: 28, name: 'Station Rond-Point Chimicolor (Ain Sebaa)', district: 'Ain Sebaa', coordinates: [33.5901, -7.6037], taxiType: 'Grand Taxi', destinations: ['Mohammedia', 'Zenata', 'Sidi Bernoussi', 'Al Qods'] },
  { id: 29, name: 'Station Place Sraghna (Derb Sultan / Habous)', district: 'Derb Sultan', coordinates: [33.5700, -7.6013], taxiType: 'Grand Taxi', destinations: ['Ain Chock', 'Californie', 'Sbata', 'Centre Ville'] },
  { id: 30, name: 'Station Boulevard d\'Anfa / Rond-Point des Sports (Bourgogne)', district: 'Bourgogne', coordinates: [33.5923, -7.6411], taxiType: 'Grand Taxi', destinations: ['Ain Diab', 'Hay Hassani', 'Oulfa', 'Casa-Port'] },
]

export const hasGrandTaxi = (station) => /grand/i.test(station.taxiType)
export const hasPetitTaxi = (station) => /petit/i.test(station.taxiType)

export function getStation(stations, id) {
  return stations.find((station) => station.id === Number(id)) || null
}

export function filterStations(stations, query, taxiType, translate = (value) => value) {
  const needle = query.trim().toLocaleLowerCase()
  return stations.filter((station) => {
    if (taxiType === TAXI_FILTERS.GRAND && !hasGrandTaxi(station)) return false
    if (taxiType === TAXI_FILTERS.PETIT && !hasPetitTaxi(station)) return false
    if (!needle) return true
    const localizedValues = [station.name, station.district, ...station.destinations].map(translate)
    const haystack = [station.name, station.district, station.taxiType, ...station.destinations, ...localizedValues].join(' ').toLocaleLowerCase()
    return haystack.includes(needle)
  })
}

export function distanceMeters(from, to) {
  const earthRadius = 6371000
  const toRadians = (degrees) => (degrees * Math.PI) / 180
  const deltaLat = toRadians(to[0] - from[0])
  const deltaLon = toRadians(to[1] - from[1])
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRadians(from[0])) * Math.cos(toRadians(to[0])) * Math.sin(deltaLon / 2) ** 2
  return 2 * earthRadius * Math.asin(Math.sqrt(a))
}

export function findNearestStation(stations, latitude, longitude) {
  return stations.reduce((best, station) => {
    const meters = distanceMeters([latitude, longitude], station.coordinates)
    return !best || meters < best.meters ? { station, meters } : best
  }, null)
}

export function formatDistance(meters) {
  const kilometers = meters / METERS_PER_KILOMETER
  return kilometers < 1 ? `${Math.round(meters)} m` : `${kilometers.toFixed(1)} km`
}

export function buildStationHaystack(station) {
  return [station.name, station.district, ...station.destinations].join(' ').toLocaleLowerCase()
}
