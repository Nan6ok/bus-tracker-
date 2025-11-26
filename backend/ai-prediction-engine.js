const tf = require('@tensorflow/tfjs-node');
const brain = require('brain.js');

class 巴士AI預測引擎 {
    constructor() {
        this.位置預測模型 = null;
        this.交通預測模型 = null;
        this.需求預測模型 = null;
        this.訓練數據庫 = new Map();
        this.模型版本 = 'v2.1.0';
        this.初始化AI引擎();
    }

    async 初始化AI引擎() {
        console.log('🧠 初始化巴士AI預測引擎...');
        
        // 加載預訓練模型
        await this.加載預訓練模型();
        
        // 初始化神經網絡
        await this.初始化神經網絡();
        
        // 啟動模型更新服務
        this.啟動模型更新服務();
        
        console.log('✅ AI預測引擎就緒');
    }

    async 加載預訓練模型() {
        try {
            // 加載TensorFlow.js模型
            this.位置預測模型 = await tf.loadLayersModel('file://./models/position-prediction/model.json');
            this.交通預測模型 = await tf.loadLayersModel('file://./models/traffic-prediction/model.json');
            
            console.log('✅ 預訓練模型加載完成');
        } catch (錯誤) {
            console.log('⚠️ 無法加載預訓練模型，將初始化新模型');
            await this.初始化新模型();
        }
    }

    async 初始化新模型() {
        // 位置預測模型 (LSTM + 注意力機制)
        this.位置預測模型 = tf.sequential({
            layers: [
                tf.layers.lstm({
                    units: 128,
                    returnSequences: true,
                    inputShape: [10, 8] // 10個時間步，8個特徵
                }),
                tf.layers.attention(),
                tf.layers.lstm({ units: 64 }),
                tf.layers.dense({ units: 32, activation: 'relu' }),
                tf.layers.dropout({ rate: 0.3 }),
                tf.layers.dense({ units: 2, activation: 'linear' }) // 經度, 緯度
            ]
        });

        // 交通預測模型
        this.交通預測模型 = tf.sequential({
            layers: [
                tf.layers.conv1d({
                    filters: 64,
                    kernelSize: 3,
                    activation: 'relu',
                    inputShape: [20, 6]
                }),
                tf.layers.maxPooling1d({ poolSize: 2 }),
                tf.layers.lstm({ units: 50, returnSequences: true }),
                tf.layers.lstm({ units: 50 }),
                tf.layers.dense({ units: 25, activation: 'relu' }),
                tf.layers.dense({ units: 3, activation: 'softmax' }) // 暢順, 緩慢, 擠塞
            ]
        });

        // 編譯模型
        this.位置預測模型.compile({
            optimizer: 'adam',
            loss: 'meanSquaredError',
            metrics: ['accuracy']
        });

        this.交通預測模型.compile({
            optimizer: 'rmsprop',
            loss: 'categoricalCrossentropy',
            metrics: ['accuracy']
        });

        console.log('✅ 新模型初始化完成');
    }

    async 預測巴士位置(巴士ID, 當前數據) {
        const 特徵 = await this.提取位置特徵(巴士ID, 當前數據);
        const 輸入張量 = tf.tensor3d([特徵]);
        
        try {
            const 預測結果 = this.位置預測模型.predict(輸入張量);
            const 預測數組 = await 預測結果.data();
            
            輸入張量.dispose();
            預測結果.dispose();
            
            return {
                緯度: 預測數組[0],
                經度: 預測數組[1],
                置信度: this.計算預測置信度(特徵),
                時間戳: new Date(Date.now() + 5 * 60 * 1000) // 5分鐘後
            };
        } catch (錯誤) {
            console.error('位置預測錯誤:', 錯誤);
            return 當前數據.location; // 退回當前位置
        }
    }

    async 提取位置特徵(巴士ID, 當前數據) {
        // 獲取歷史軌跡
        const 歷史軌跡 = await this.獲取歷史軌跡(巴士ID, 10);
        
        // 提取時間特徵
        const 時間特徵 = this.提取時間特徵(當前數據.timestamp);
        
        // 提取環境特徵
        const 環境特徵 = await this.提取環境特徵(當前數據.location);
        
        // 組合所有特徵
        return [...歷史軌跡, ...時間特徵, ...環境特徵];
    }

    async 獲取歷史軌跡(巴士ID, 點數) {
        // 從數據庫獲取最近的巴士位置歷史
        const 歷史數據 = await this.數據庫.獲取巴士歷史(巴士ID, 點數);
        
        return 歷史數據.map(記錄 => [
            記錄.location.lat,
            記錄.location.lng,
            記錄.speed / 80, // 歸一化
            record.bearing / 360, // 歸一化
            Math.sin(record.timestamp.getHours() * Math.PI / 12),
            Math.cos(record.timestamp.getHours() * Math.PI / 12),
            record.timestamp.getDay() / 7,
            this.計算加速度(記錄, 歷史數據)
        ]);
    }

    計算加速度(當前記錄, 歷史數據) {
        if (歷史數據.length < 2) return 0;
        
        const 前一個記錄 = 歷史數據[1];
        const 時間差 = (當前記錄.timestamp - 前一個記錄.timestamp) / 1000; // 秒
        const 速度差 = 當前記錄.speed - 前一個記錄.speed;
        
        return 時間差 > 0 ? 速度差 / 時間差 : 0;
    }

    提取時間特徵(時間戳) {
        const 日期 = new Date(時間戳);
        
        return [
            Math.sin(日期.getHours() * Math.PI / 12),
            Math.cos(日期.getHours() * Math.PI / 12),
            Math.sin(日期.getDay() * 2 * Math.PI / 7),
            Math.cos(日期.getDay() * 2 * Math.PI / 7),
            日期.getMonth() / 12,
            日期.getDate() / 31
        ];
    }

    async 提取環境特徵(位置) {
        // 獲取周邊環境信息
        const 交通狀況 = await this.獲取實時交通(位置);
        const 天氣影響 = await this.獲取天氣影響(位置);
        const 道路工程 = await this.檢查道路工程(位置);
        
        return [
            交通狀況.level / 3, // 歸一化
            天氣影響.rainIntensity / 10,
            天氣影響.temperature / 40,
            道路工程 ? 1 : 0,
            this.計算坡度(位置),
            this.計算道路複雜度(位置)
        ];
    }

    計算預測置信度(特徵) {
        // 基於特徵質量和模型信心計算置信度
        const 特徵完整性 = 特徵.filter(f => f !== null && f !== undefined).length / 特徵.length;
        const 特徵方差 = this.計算特徵方差(特徵);
        
        return Math.min(特徵完整性 * 0.7 + (1 - 特徵方差) * 0.3, 1);
    }

    計算特徵方差(特徵) {
        if (特徵.length === 0) return 1;
        
        const 平均值 = 特徵.reduce((a, b) => a + b, 0) / 特徵.length;
        const 方差 = 特徵.reduce((a, b) => a + Math.pow(b - 平均值, 2), 0) / 特徵.length;
        
        return Math.min(方差, 1);
    }

    // 交通擁堵預測
    async 預測交通擁堵(區域, 時間範圍) {
        const 歷史模式 = await this.分析歷史交通模式(區域);
        const 實時因素 = await this.分析實時因素(區域);
        const 特殊事件 = await this.檢查特殊事件(區域);
        
        const 輸入特徵 = [...歷史模式, ...實時因素, ...特殊事件];
        const 輸入張量 = tf.tensor2d([輸入特徵]);
        
        const 預測結果 = this.交通預測模型.predict(輸入張量);
        const 概率分佈 = await 預測結果.data();
        
        輸入張量.dispose();
        預測結果.dispose();
        
        return {
            暢順: 概率分佈[0],
            緩慢: 概率分佈[1], 
            擠塞: 概率分佈[2],
            預測時間: new Date(Date.now() + 時間範圍 * 60 * 1000)
        };
    }

    // 乘客需求預測
    async 預測乘客需求(路線, 時間段) {
        const 歷史需求 = await this.獲取歷史需求數據(路線, 時間段);
        const 影響因素 = await this.分析需求影響因素(路線, 時間段);
        
        // 使用Brain.js進行需求預測
        const 網絡配置 = {
            hiddenLayers: [20, 15, 10],
            activation: 'sigmoid',
            learningRate: 0.3
        };

        this.需求預測模型 = new brain.NeuralNetwork(網絡配置);
        
        const 訓練數據 = 歷史需求.map(記錄 => ({
            input: this.準備需求特徵(記錄, 影響因素),
            output: { demand: 記錄.passengerCount / 100 } // 歸一化
        }));

        this.需求預測模型.train(訓練數據, {
            iterations: 2000,
            errorThresh: 0.005,
            log: true,
            logPeriod: 100
        });

        const 當前特徵 = this.準備需求特徵({}, 影響因素);
        const 預測結果 = this.需求預測模型.run(當前特徵);
        
        return {
            預計乘客量: Math.round(預測結果.demand * 100),
            置信區間: this.計算置信區間(預測結果),
            建議班次: this.計算建議班次(預測結果.demand)
        };
    }

    準備需求特徵(需求記錄, 影響因素) {
        return {
            時間: (需求記錄.hour || new Date().getHours()) / 24,
            星期: (需求記錄.dayOfWeek || new Date().getDay()) / 7,
            天氣: 影響因素.weather / 10,
            假期: 影響因素.isHoliday ? 1 : 0,
            特殊活動: 影響因素.specialEvents ? 1 : 0,
            學校日: 影響因素.isSchoolDay ? 1 : 0
        };
    }

    啟動模型更新服務() {
        // 每6小時更新模型
        setInterval(async () => {
            await this.更新預測模型();
        }, 6 * 60 * 60 * 1000);

        // 每週重新訓練
        setInterval(async () => {
            await this.重新訓練模型();
        }, 7 * 24 * 60 * 60 * 1000);
    }

    async 更新預測模型() {
        console.log('🔄 更新預測模型...');
        
        try {
            const 新數據 = await this.收集訓練數據();
            await this.增量訓練(新數據);
            console.log('✅ 模型更新完成');
        } catch (錯誤) {
            console.error('模型更新錯誤:', 錯誤);
        }
    }

    async 重新訓練模型() {
        console.log('🎯 重新訓練預測模型...');
        
        try {
            const 完整數據集 = await this.收集完整訓練數據();
            await this.完整訓練(完整數據集);
            await this.保存模型();
            console.log('✅ 模型重新訓練完成');
        } catch (錯誤) {
            console.error('模型重新訓練錯誤:', 錯誤);
        }
    }

    // 模型評估和驗證
    async 評估模型性能() {
        const 測試數據 = await this.準備測試數據();
        
        const 位置評估 = await this.評估位置模型(測試Data.位置測試集);
        const 交通評估 = await this.評估交通模型(測試Data.交通測試集);
        const 需求評估 = await this.評估需求模型(測試Data.需求測試集);
        
        return {
            位置預測: 位置評估,
            交通預測: 交通評估,
            需求預測: 需求評估,
            總體分數: (位置評估.accuracy + 交通評估.accuracy + 需求評估.accuracy) / 3
        };
    }

    async 評估位置模型(測試集) {
        let 總誤差 = 0;
        let 正確預測 = 0;
        
        for (const 測試用例 of 測試集) {
            const 預測位置 = await this.預測巴士位置(測試用例.巴士ID, 測試用例.輸入);
            const 實際位置 = 測試用例.實際位置;
            
            const 誤差 = this.計算位置誤差(預測位置, 實際位置);
            總誤差 += 誤差;
            
            if (誤差 < 0.1) { // 100米內認為正確
                正確預測++;
            }
        }
        
        return {
            平均誤差: 總誤差 / 測試集.length,
            準確率: 正確預測 / 測試集.length,
            測試數量: 測試集.length
        };
    }

    計算位置誤差(預測位置, 實際位置) {
        // 計算兩個位置之間的距離 (公里)
        const R = 6371; // 地球半徑公里
        const 緯度差 = (實際位置.lat - 預測位置.lat) * Math.PI / 180;
        const 經度差 = (實際位置.lng - 預測位置.lng) * Math.PI / 180;
        
        const a = Math.sin(緯度差/2) * Math.sin(緯度差/2) +
                  Math.cos(預測位置.lat * Math.PI / 180) * Math.cos(實際位置.lat * Math.PI / 180) *
                  Math.sin(經度差/2) * Math.sin(經度差/2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    }
}

module.exports = { 巴士AI預測引擎 };
