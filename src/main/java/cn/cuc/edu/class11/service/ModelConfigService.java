package cn.cuc.edu.class11.service;

import cn.cuc.edu.class11.entity.ModelConfig;
import cn.cuc.edu.class11.repository.ModelConfigRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ModelConfigService {
    private final ModelConfigRepository modelConfigRepository;

    public ModelConfig saveOrUpdate(String userId, String baseUrl, String apiKey, String model) {
        Optional<ModelConfig> existing = modelConfigRepository.findByUserId(userId);
        ModelConfig config = existing.orElseGet(ModelConfig::new);
        config.setUserId(userId);
        config.setBaseUrl(baseUrl);
        config.setApiKey(apiKey);
        config.setModel(model);
        return modelConfigRepository.save(config);
    }

    public ModelConfig getByUserId(String userId) {
        return modelConfigRepository.findByUserId(userId).orElse(null);
    }
}
