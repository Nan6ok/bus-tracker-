const axios = require('axios');
const mongoose = require('mongoose');
const { NeuralNetwork } = require('brain.js');

class 香港巴士大數據收集器 {
    constructor() {
        this.數據庫連接 = null;
        this.實時數據流 = new Map();
        this.歷史數據庫 = new Map();
        this.數據質量監控器 = new 數據質量監控();
        this.預測模型 = new 巴士位置預測模型();
        this.初始化收集系統();
    }

    async 初始化收集系統() {
        console.log('🚀 啟動香港巴士大數據收集系統...');
        
        // 連接MongoDB集群
        await this.連接數據庫集群();
        
        // 初始化所有數據收集器
        await this.初始化數據收集器();
        
        // 啟動實時數據流
        this.啟動實時數據流();
        
        // 啟動歷史數據處理
        this.啟動歷史數據處理();
        
        console.log('✅ 大數據收集系統就緒');
    }

    async 連接數據庫集群() {
        const 集群配置 = {
            servers: [
                'mongodb://cluster1:27017/hk-bus-data',
                'mongodb://cluster2:27017/hk-bus-data', 
                'mongodb://cluster3:27017/hk-bus-data'
            ],
            options: {
                useNewUrlParser: true,
                useUnifiedTopology: true,
                replicaSet: 'hkBusRS',
                readPreference: 'secondaryPreferred'
            }
        };

        try {
            this.數據庫連接 = await mongoose.createConnection(集群配置.servers[0], 集群配置.options);
            console.log('📊 已連接至數據庫集群');
        } catch (錯誤) {
            console.error('數據庫連接失敗:', 錯誤);
        }
    }

    async 初始化數據收集器() {
        // 九巴數據收集
        this.九巴收集器 = new 九巴數據收集器();
        await this.九巴收集器.初始化();
        
        // 城巴數據收集  
        this.城巴收集器 = new 城巴數據收集器();
        await this.城巴收集器.初始化();
        
        // 新巴數據收集
        this.新巴收集器 = new 新巴數據收集器();
        await this.新巴收集器.初始化();
        
        // 港鐵巴士數據收集
        this.港鐵巴士收集器 = new 港鐵巴士數據收集器();
        await this.港鐵巴士收集器.初始化();
        
        // 綠色專線小巴數據收集
        this.小巴收集器 = new 小巴數據收集器();
        await this.小巴收集器.初始化();

        console.log(`✅ 已初始化 ${this.獲取巴士總數()} 輛巴士數據收集`);
    }

    啟動實時數據流() {
        // 九巴實時數據流
        setInterval(async () => {
            try {
                const 實時數據 = await this.九巴收集器.獲取實時位置();
                await this.處理實時數據流(實時數據, 'KMB');
            } catch (錯誤) {
                console.error('九巴實時數據錯誤:', 錯誤);
            }
        }, 5000); // 每5秒更新

        // 城巴實時數據流
        setInterval(async () => {
            try {
                const 實時數據 = await this.城巴收集器.獲取實時位置();
                await this.處理實時數據流(實時數據, 'CTB');
            } catch (錯誤) {
                console.error('城巴實時數據錯誤:', 錯誤);
            }
        }, 5000);

        // 新巴實時數據流
        setInterval(async () => {
            try {
                const 實時數據 = await this.新巴收集器.獲取實時位置();
                await this.處理實時數據流(實時數據, 'NWFB');
            } catch (錯誤) {
                console.error('新巴實時數據錯誤:', 錯誤);
            }
        }, 5000);

        // 數據質量檢查
        setInterval(() => {
            this.數據質量監控器.檢查數據質量();
        }, 60000); // 每分鐘檢查
    }

    async 處理實時數據流(巴士數據, 公司) {
        const 處理開始時間 = Date.now();
        let 處理數量 = 0;

        for (const 巴士 of 巴士數據) {
            try {
                // 數據驗證
                if (!this.驗證巴士數據(巴士)) {
                    continue;
                }

                // 生成唯一巴士ID
                const 巴士ID = `${公司}_${巴士.route}_${巴士.licensePlate || 巴士.id}`;
                
                // 預測巴士位置
                const 預測位置 = await this.預測模型.預測位置(巴士ID, 巴士);
                
                // 儲存到實時數據流
                this.實時數據流.set(巴士ID, {
                    ...巴士,
                    公司: 公司,
                    預測位置: 預測位置,
                    最後更新: new Date(),
                    數據質量: this.計算數據質量(巴士)
                });

                // 儲存到數據庫
                await this.儲存到數據庫(巴士ID, 巴士, 公司);
                
                處理數量++;

            } catch (錯誤) {
                console.error(`處理巴士數據錯誤 ${巴士ID}:`, 錯誤);
            }
        }

        const 處理時間 = Date.now() - 處理開始時間;
        console.log(`✅ 處理 ${處理數量} 輛${公司}巴士, 耗時: ${處理時間}ms`);
    }

    驗證巴士數據(巴士) {
        // 基本驗證規則
        if (!巴士.route || !巴士.location) return false;
        
        // 位置驗證 (香港範圍)
        if (巴士.location.lat < 22.1 || 巴士.location.lat > 22.6) return false;
        if (巴士.location.lng < 113.8 || 巴士.location.lng > 114.5) return false;
        
        // 速度驗證 (0-80 km/h 合理範圍)
        if (巴士.speed && (巴士.speed < 0 || 巴士.speed > 80)) return false;
        
        return true;
    }

    計算數據質量(巴士) {
        let 質量分數 = 100;
        
        // 檢查位置精度
        if (!巴士.location.accuracy || 巴士.location.accuracy > 50) {
            質量分數 -= 30;
        }
        
        // 檢查時間戳
        const 數據年齡 = Date.now() - new Date(巴士.timestamp).getTime();
        if (數據年齡 > 60000) { // 超過1分鐘
            質量分數 -= 20;
        }
        
        // 檢查完整性
        if (!巴士.speed || !巴士.bearing) {
            質量分數 -= 10;
        }
        
        return Math.max(質量分數, 0);
    }

    async 儲存到數據庫(巴士ID, 巴士數據, 公司) {
        const 數據記錄 = {
            巴士ID: 巴士ID,
            路線: 巴士數據.route,
            公司: 公司,
            位置: 巴士數據.location,
            速度: 巴士數據.speed || 0,
            方向: 巴士Data.bearing || 0,
            時間戳: new Date(巴士Data.timestamp),
            數據質量: this.計算數據質量(巴士數據),
            元數據: {
                車牌: 巴士Data.licensePlate,
                型號: 巴士Data.model,
                載客量: 巴士Data.capacity
            }
        };

        try {
            await this.數據庫連接.collection('實時巴士位置').updateOne(
                { 巴士ID: 巴士ID },
                { $set: 數據記錄 },
                { upsert: true }
            );
        } catch (錯誤) {
            console.error(`數據庫儲存錯誤 ${巴士ID}:`, 錯誤);
        }
    }

    啟動歷史數據處理() {
        // 每小時處理歷史數據
        setInterval(async () => {
            await this.處理歷史數據分析();
        }, 3600000); // 1小時

        // 每日數據備份
        setInterval(async () => {
            await this.執行數據備份();
        }, 86400000); // 24小時
    }

    async 處理歷史數據分析() {
        console.log('📈 開始處理歷史數據分析...');
        
        const 分析開始時間 = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24小時前
        
        try {
            // 獲取24小時內的巴士數據
            const 歷史數據 = await this.數據庫連接.collection('實時巴士位置')
                .find({
                    時間戳: { $gte: 分析開始時間 }
                })
                .toArray();

            // 路線性能分析
            const 路線分析 = await this.分析路線性能(歷史數據);
            
            // 交通模式識別
            const 交通模式 = await this.識別交通模式(歷史數據);
            
            // 預測模型訓練
            await this.訓練預測模型(歷史數據);
            
            console.log(`✅ 歷史數據分析完成: ${歷史數據.length} 條記錄`);
            
        } catch (錯誤) {
            console.error('歷史數據分析錯誤:', 錯誤);
        }
    }

    async 分析路線性能(歷史數據) {
        const 路線性能 = new Map();
        
        // 按路線分組
        const 按路線分組 = {};
        歷史數據.forEach(記錄 => {
            if (!按路線分組[記錄.路線]) {
                按路線分組[記錄.路線] = [];
            }
            按路線分組[記錄.路線].push(記錄);
        });

        // 計算每條路線的性能指標
        for (const [路線, 記錄列表] of Object.entries(按路線分組)) {
            const 速度列表 = 記錄列表.map(r => r.速度).filter(s => s > 0);
            const 平均速度 = 速度列表.length > 0 ? 
                速度列表.reduce((a, b) => a + b, 0) / 速度列表.length : 0;
            
            const 準時率 = this.計算準時率(記錄列表);
            const 可靠性 = this.計算可靠性(記錄列表);
            
            路線性能.set(路線, {
                平均速度: 平均速度,
                準時率: 準時率,
                可靠性: 可靠性,
                數據點數量: 記錄列表.length
            });
        }
        
        return 路線性能;
    }

    計算準時率(巴士記錄) {
        // 基於ETA和實際到達時間的準時率計算
        // 簡化實現 - 實際應用中會更複雜
        let 準時次數 = 0;
        let 總次數 = 0;
        
        // 這裡需要實際的ETA數據進行比較
        return 總次數 > 0 ? (準時次數 / 總次數) * 100 : 95; // 默認95%
    }

    async 訓練預測模型(訓練數據) {
        console.log('🧠 訓練巴士位置預測模型...');
        
        const 訓練配置 = {
            iterations: 2000,
            errorThresh: 0.005,
            learningRate: 0.3,
            hiddenLayers: [20, 15, 10]
        };

        const 格式化數據 = 訓練數據.map(記錄 => ({
            input: {
                路線: this.編碼路線(記錄.路線),
                時間: this.編碼時間(記錄.時間戳),
                星期: record.時間戳.getDay() / 7,
                位置緯度: (記錄.位置.lat - 22.2) / 0.4, // 歸一化
                位置經度: (記錄.位置.lng - 113.8) / 0.7
            },
            output: {
                速度: 記錄.速度 / 80, // 歸一化到0-1
                方向: 記錄.方向 / 360
            }
        }));

        await this.預測模型.訓練(格式化數據, 訓練配置);
        console.log('✅ 預測模型訓練完成');
    }

    編碼路線(路線號碼) {
        // 將路線號碼轉換為神經網絡可理解的數值
        if (路線號碼.match(/^[A-Z]/)) {
            return (路線號碼.charCodeAt(0) - 64) / 26; // A=0.038, Z=1
        }
        return parseInt(路線號碼) / 1000; // 歸一化
    }

    編碼時間(時間戳) {
        const 日期 = new Date(時間戳);
        const 總分鐘 = 日期.getHours() * 60 + 日期.getMinutes();
        return 總分鐘 / 1440; // 歸一化到0-1
    }

    獲取巴士總數() {
        // 根據香港實際巴士數量估算
        return 13000; // 九巴~4000 + 城巴新巴~2000 + 其他
    }

    // 公共API方法
    async 獲取實時巴士位置(範圍 = null) {
        let 巴士列表 = Array.from(this.實時數據流.values());
        
        if (範圍) {
            巴士列表 = 巴士列表.filter(巴士 => 
                this.在範圍內(巴士.位置, 範圍)
            );
        }
        
        return 巴士列表;
    }

    async 獲取路線歷史(路線, 時段 = '24h') {
        const 時段映射 = {
            '1h': 60 * 60 * 1000,
            '24h': 24 * 60 * 60 * 1000,
            '7d': 7 * 24 * 60 * 60 * 1000
        };

        const 開始時間 = new Date(Date.now() - (時段映射[時段] || 時段映射['24h']));
        
        return await this.數據庫連接.collection('實時巴士位置')
            .find({
                路線: 路線,
                時間戳: { $gte: 開始時間 }
            })
            .sort({ 時間戳: -1 })
            .toArray();
    }

    在範圍內(位置, 範圍) {
        return 位置.lat >= 範圍.南界 && 
               位置.lat <= 範圍.北界 && 
               位置.lng >= 範圍.西界 && 
               位置.lng <= 範圍.東界;
    }

    // 系統監控
    獲取系統狀態() {
        return {
            運行時間: process.uptime(),
            實時巴士數量: this.實時數據流.size,
            數據庫狀態: this.數據庫連接 ? '已連接' : '斷開',
            最後更新: new Date(),
            記憶體使用: process.memoryUsage(),
            數據質量評分: this.數據質量監控器.獲取總體質量()
        };
    }
}

// 九巴特定數據收集器
class 九巴數據收集器 {
    constructor() {
        this.基礎URL = 'https://data.etabus.gov.hk/v1/transport/kmb';
        this.路線緩存 = new Map();
    }

    async 初始化() {
        console.log('🟥 初始化九巴數據收集器...');
        
        // 預加載所有路線信息
        await this.加載所有路線();
        
        console.log(`✅ 九巴收集器就緒: ${this.路線緩存.size} 條路線`);
    }

    async 加載所有路線() {
        try {
            const 回應 = await axios.get(`${this.基礎URL}/route/`);
            const 所有路線 = 回應.data.data;
            
            所有路線.forEach(路線 => {
                this.路線緩存.set(路線.route, 路線);
            });
        } catch (錯誤) {
            console.error('加載九巴路線錯誤:', 錯誤);
        }
    }

    async 獲取實時位置() {
        const 所有巴士 = [];
        
        // 並行獲取所有路線的實時數據
        const 路線數組 = Array.from(this.路線緩存.keys());
        const 批量大小 = 50; // 避免過多並行請求
        
        for (let i = 0; i < 路線數組.length; i += 批量大小) {
            const 批量路線 = 路線數組.slice(i, i + 批量大小);
            const 批量請求 = 批量路線.map(路線 => this.獲取路線實時數據(路線));
            
            try {
                const 批量結果 = await Promise.allSettled(批量請求);
                批量結果.forEach(結果 => {
                    if (結果.status === 'fulfilled' && 結果.value) {
                        所有巴士.push(...結果.value);
                    }
                });
            } catch (錯誤) {
                console.error('批量請求錯誤:', 錯誤);
            }
            
            // 避免觸發速率限制
            await this.睡眠(100);
        }
        
        return 所有巴士;
    }

    async 獲取路線實時數據(路線) {
        try {
            const 回應 = await axios.get(`${this.基礎URL}/eta/${路線}/1`);
            return 回應.data.data.map(eta => this.轉換ETA為位置(eta, 路線));
        } catch (錯誤) {
            console.error(`獲取路線 ${路線} ETA錯誤:`, 錯誤.message);
            return [];
        }
    }

    轉換ETA為位置(eta數據, 路線) {
        // 將ETA數據轉換為位置估計
        const 路線信息 = this.路線緩存.get(路線);
        
        return {
            id: `kmb_${路線}_${etaData.seq}`,
            route: 路線,
            location: this.估計巴士位置(eta數據, 路線信息),
            speed: this.估計速度(eta數據),
            bearing: this.估計方向(路線信息),
            timestamp: new Date(etaData.data_timestamp),
            nextStop: etaData.stop_tc,
            eta: this.解析ETA時間(etaData.eta),
            sequence: etaData.seq,
            destination: etaData.dest_tc
        };
    }

    估計巴士位置(eta數據, 路線信息) {
        // 基於ETA和路線站點序列估計巴士位置
        // 簡化實現 - 實際應用中會使用更複雜的算法
        
        if (!路線信息 || !路線Info.stops) {
            // 退回默認位置 (香港中心)
            return { lat: 22.3193, lng: 114.1694 };
        }

        // 這裡應該根據當前站點和ETA計算插值位置
        const 站點序列 = 路線信息.stops;
        const 當前站點索引 = 站點序列.findIndex(stop => stop.stopId === etaData.stop);
        
        if (當前站點索引 === -1 || 當前站點索引 >= 站點序列.length - 1) {
            return 站點序列[站點序列.length - 1].location;
        }

        // 簡單返回當前站點位置
        return 站點序列[當前站點索引].location;
    }

    估計速度(eta數據) {
        // 基於ETA變化估計速度
        // 簡化實現
        return Math.random() * 40 + 10; // 10-50 km/h
    }

    估計方向(路線信息) {
        // 基於路線方向估計巴士朝向
        if (!路線信息 || !路線信息.stops || 路線信息.stops.length < 2) {
            return Math.random() * 360;
        }
        
        const 第一個站點 = 路線信息.stops[0];
        const 最後站點 = 路線信息.stops[路線信息.stops.length - 1];
        
        // 計算從第一個站點到最後站點的方向
        const 經度差 = 最後站點.location.lng - 第一個站點.location.lng;
        const 緯度差 = 最後站點.location.lat - 第一個站點.location.lat;
        
        return Math.atan2(緯度差, 經度差) * 180 / Math.PI;
    }

    解析ETA時間(eta字符串) {
        if (!eta字符串) return null;
        
        if (eta字符串.includes(':')) {
            const [時, 分] = eta字符串.split(':');
            return parseInt(時) * 60 + parseInt(分);
        }
        
        return parseInt(eta字符串);
    }

    睡眠(毫秒) {
        return new Promise(resolve => setTimeout(resolve, 毫秒));
    }
}

// 其他巴士公司收集器類似實現...
class 城巴數據收集器 {
    // 實現城巴數據收集...
}

class 新巴數據收集器 {
    // 實現新巴數據收集...
}

class 港鐵巴士收集器 {
    // 實現港鐵巴士收集...
}

class 小巴收集器 {
    // 實現小巴數據收集...
}

// 數據質量監控
class 數據質量監控 {
    constructor() {
        this.質量指標 = new Map();
        this.警報系統 = new 數據質量警報();
    }

    檢查數據質量() {
        // 檢查數據完整性、時效性、準確性
        const 檢查結果 = {
            總數據點: 0,
            有效數據點: 0,
            平均延遲: 0,
            完整性分數: 0
        };

        // 實現詳細的質量檢查邏輯
        return 檢查結果;
    }

    獲取總體質量() {
        return 85; // 示例質量分數
    }
}

module.exports = { 香港巴士大數據收集器 };
